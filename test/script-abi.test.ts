// WASM-HOST H13: the guards beside the ports. The built product writes no ABI 0 or ABI 1 script: every program row
// carries its v2, every decision row is abi '2.0', every return module is abi 2, and no Wasm blob exports ABI 0's
// on_tick (the engine census's rules, engine test/script-abi-census.test.ts). Every v2 return projection lays out inside
// its own pages, as shard-nalati's are (Brasscap writes none today; a first one is laid out here before it ships).
// oxlint-disable-next-line import/no-nodejs-modules -- node:test runs this beside the other sim tests.
import { test } from 'node:test';
// oxlint-disable-next-line import/no-nodejs-modules -- Plain assertions, no test framework dependency.
import assert from 'node:assert/strict';
// oxlint-disable-next-line import/no-nodejs-modules -- The guard reads the built product.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
// oxlint-disable-next-line import/no-nodejs-modules -- Resolve the built folder from the repo root.
import { join, resolve } from 'node:path';
import { returnProjectionV2Layout } from '@wildshard/format/returnProjectionV2';

const BUILT = resolve(import.meta.dirname, '../out/brasscap-mesa');
const WASM = /^(?:blobs\/wasm\/)?([0-9a-f]{64})(?:\.wasm)?$/u;
const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const files = (directory: string): string[] => readdirSync(directory).flatMap(name => {
  const path = join(directory, name); return statSync(path).isDirectory() ? files(path) : [path];
});
function sections(): Map<string, unknown> {
  if (!existsSync(join(BUILT, 'shard.json'))) throw new Error('No built product: run pnpm check:shard first');
  const out = new Map<string, unknown>([['shard.json', JSON.parse(readFileSync(join(BUILT, 'shard.json'), 'utf8'))]]), root = join(BUILT, 'sections');
  for (const path of files(root)) if (path.endsWith('.json')) out.set(path.slice(root.length + 1, -'.json'.length), JSON.parse(readFileSync(path, 'utf8')));
  return out;
}
/** Each object in the product with the section it sits in. */
function rows(): { section: string; value: Record<string, unknown> }[] {
  const out: { section: string; value: Record<string, unknown> }[] = [];
  for (const [section, document] of sections()) {
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) { for (const item of value) walk(item); return; }
      if (!record(value)) return;
      out.push({ section, value });
      for (const child of Object.values(value)) walk(child);
    };
    walk(document);
  }
  return out;
}

test('every written program carries v2, and no row or blob is ABI 0 or ABI 1', () => {
  const old: string[] = [];
  for (const { section, value } of rows()) {
    const script = value['script'];
    if (record(script) && typeof script['module'] === 'string' && ('bytes' in value || section === 'actors/spawn-scripts') && value['v2'] === undefined && script['abi'] !== '2.0')
      old.push(`program ${String(script['id'])} (${section})`);
    if (typeof value['module'] === 'string' && typeof value['id'] === 'string') {
      if (section === 'sim/scripts' && value['abi'] !== '2.0') old.push(`decision ${value['id']}`);
      if (section === 'actors/return-scripts' && value['abi'] !== 2) old.push(`return module ${value['id']}`);
    }
  }
  const wasm = join(BUILT, 'blobs', 'wasm');
  for (const name of readdirSync(wasm)) {
    const hash = WASM.exec(name)?.[1]; if (hash === undefined) continue;
    const exported = WebAssembly.Module.exports(new WebAssembly.Module(readFileSync(join(wasm, name)))).map(row => row.name);
    if (exported.includes('on_tick')) old.push(`ABI 0 module ${hash.slice(0, 12)}`);
  }
  assert.deepEqual(old, []);
});

test('every v2 return projection lays out inside its own pages', () => {
  const projections = rows().flatMap(({ value }) => {
    const v2 = value['v2'];
    return record(v2) && record(v2['artifact']) && Array.isArray(v2['fields']) ? [v2] : [];
  });
  for (const candidate of projections) {
    const artifact = candidate['artifact'] as { pages: number; ioBytes: number };
    const layout = returnProjectionV2Layout((candidate['fields'] as unknown[]).length, artifact.pages, candidate['outputCapacity'] as number,
      candidate['groups'] as never, candidate['queries'] as never, candidate['batch'] as never);
    assert.equal(layout.bytes, artifact.ioBytes);
    assert.ok(layout.bytes <= artifact.pages * 65_536);
  }
});
