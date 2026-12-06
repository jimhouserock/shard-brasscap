// Brasscap Mesa's shard declaration: the program `wildshard build` runs lives in generators/shard.ts (the scene and the
// data shard's gameplay rows, with the gate's and sand ring's ABI v2 scripts, generators/scripts.ts); this file only
// names it and the build options.
import { generate as generateBrasscap } from './generators/shard';

export const generate: typeof generateBrasscap = generateBrasscap;
// oxlint-disable-next-line import/no-default-export -- The documented author entry is the source program.
export default generate;
/** The decision scripts' AssemblyScript line budget (behaviour/wyrm.as is 40 lines). */
export const buildOptions = { asLineCeiling: 100 };
