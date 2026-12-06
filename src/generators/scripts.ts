// WASM-HOST H13: Brasscap's two numeric scripts on ABI v2's numeric frame. The gate (sources/gate.as, the server's scene
// hook bound to the player) and the sand ring (sources/sand.as, the page's particle anchors) were ABI v0 modules: the gate
// compiled by the build from shard.config's `behaviour`, the sand ring compiled once by hand into assets/wasm/sand.wasm.
// The build now compiles both with `ctx.compileNumericScript` and declares their contracts in `sim/modules`, as the sdk's
// scene state script does. The authored rows name them by placeholder: `script:gate` (rows/sim/sim.json) and
// `script:sand` (rows/sim/client-scripts.json).
import type { Shardfile } from '@wildshard/format/shardSchema';
import { numericContract } from '@wildshard/format/numericFrameV2';
import { hashImmutableBytes } from '@wildshard/format/immutable';
import type { ProjectGenerationContext } from '@wildshard/sdk/projectGeneration';

/** The pages each numeric script runs in. */
export const SCRIPT_PAGES = 1;
/** What the budgets reserve per script: the ABI v0 module's two pages, three copies, as the sdk's scene state keeps. */
const RESERVED_PAGES = 2, RESERVED_COPIES = 3;
/** The scripts the build compiles: the placeholder the rows name, the source and the `sim/modules` id. */
export const SCRIPTS = [
  { ref: 'script:gate', source: 'sources/gate.as', id: 'brasscap.gate', server: true },
  { ref: 'script:sand', source: 'sources/sand.as', id: 'brasscap.sand-ring', server: false },
] as const;

type Compiler = Pick<ProjectGenerationContext, 'compileNumericScript'>;
/** Compile one numeric script's source for ABI v2. */
export function compileBrasscapScript(compiler: Compiler, source: string): Promise<Uint8Array> {
  return compiler.compileNumericScript('script', { 'script.ts': source }, { pages: SCRIPT_PAGES });
}

/** Each script's bytes by placeholder, compiled from the sources (a cached generation step). */
export async function brasscapScripts(ctx: Compiler & Pick<ProjectGenerationContext, 'cached'>): Promise<ReadonlyMap<string, Uint8Array>> {
  const decode = new TextDecoder('utf-8', { fatal: true });
  const built = await ctx.cached({ id: 'brasscap-scripts-v2', inputs: SCRIPTS.map(row => row.source) }, async inputs => {
    const files = new Map<string, Uint8Array>();
    for (const row of SCRIPTS) {
      const source = inputs.get(row.source);
      if (source === undefined) throw new Error(`Missing script source ${row.source}`);
      files.set(row.id, await compileBrasscapScript(ctx, decode.decode(source)));
    }
    return files;
  });
  return new Map(SCRIPTS.map(row => {
    const bytes = built.get(row.id);
    if (bytes === undefined) throw new Error(`Missing compiled script ${row.id}`);
    return [row.ref, bytes] as const;
  }));
}

/** The `sim/modules` rows: each script's ABI v2 numeric contract. */
export function scriptModuleRows(scripts: ReadonlyMap<string, Uint8Array>): ({ id: string; module: string; side: 'sim' } & ReturnType<typeof numericContract>)[] {
  return SCRIPTS.map(row => {
    const bytes = scripts.get(row.ref);
    if (bytes === undefined) throw new Error(`Missing compiled script ${row.id}`);
    return { id: row.id, module: `blobs/wasm/${hashImmutableBytes(bytes)}.wasm`, side: 'sim' as const, ...numericContract(SCRIPT_PAGES) };
  });
}

/** The shardfile with each placeholder replaced by its module hash, and each module's file row, critical entry and budget:
 *  the server's script in the sim and server memory budgets (as the sdk's behaviour build charged it), the page's in the
 *  library and its budget (as rows/files.json listed the hand-compiled sand ring). */
export function withScripts(shard: Shardfile, scripts: ReadonlyMap<string, Uint8Array>): Shardfile {
  const hashes = new Map([...scripts].map(([ref, bytes]) => [ref, hashImmutableBytes(bytes)]));
  const resolveRef = (value: string): string => {
    if (!value.startsWith('script:')) return value;
    const hash = hashes.get(value);
    if (hash === undefined) throw new Error(`Unknown script ${value}`);
    return hash;
  };
  const replace = (value: unknown, key = ''): unknown => {
    if (typeof value === 'string' && (key === 'module' || key === 'scripts')) return resolveRef(value);
    if (Array.isArray(value)) return value.map(row => replace(row, key));
    if (typeof value === 'object' && value !== null) return Object.fromEntries(Object.entries(value).map(([name, row]) => [name, replace(row, name)]));
    return value;
  };
  const replaced = replace(shard) as Shardfile;
  let wire = 0, resident = 0, page = 0;
  const files: Shardfile['files'] = [], library: string[] = [];
  for (const row of SCRIPTS) {
    const bytes = scripts.get(row.ref), hash = hashes.get(row.ref);
    if (bytes === undefined || hash === undefined) throw new Error(`Missing compiled script ${row.id}`);
    files.push({ hash, kind: 'wasm', compressed: bytes.length, decoded: bytes.length, gpu: 0, triangles: 0, draws: 0, dependencies: [], critical: row.server });
    if (row.server) { wire += bytes.length; resident += bytes.length + RESERVED_PAGES * 65_536 * RESERVED_COPIES; }
    else { library.push(hash); page += bytes.length; }
  }
  const { sim, library: shelf } = replaced.budgets;
  return { ...replaced, files: [...replaced.files, ...files], critical: [...new Set([...replaced.critical, ...files.filter(file => file.critical).map(file => file.hash)])],
    library: [...replaced.library, ...library],
    budgets: { ...replaced.budgets, sim: { resident: sim.resident + resident, compressed: sim.compressed + wire },
      library: { resident: shelf.resident + page, compressed: shelf.compressed + page } },
    serverBudget: { ...replaced.serverBudget, memory: replaced.serverBudget.memory + resident } };
}
