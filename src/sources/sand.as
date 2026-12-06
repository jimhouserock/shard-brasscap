// Brasscap Mesa's particle anchors (BM-5), a client script on ABI v2's numeric frame (WASM-HOST H13; its ABI v0 build is
// test/fixtures/sand.v0.as, which test/script-ports.test.ts runs beside it): the Dust Wyrm's sand-ring tell and its open
// gullet. Presentation only. It reads its one copied shared field and its declared parameters, and writes one particle
// op (104) per emitter while that field is 1; an anchor has no pose. The build compiles it (`ctx.compileNumericScript`,
// generators/scripts.ts).
//
// Inputs: [tick, divisor/60, frozen, self, x, y, z, readCount, ...values]
// parameters (query 410): [count, rate, emitter]: `count` emitters from `emitter` on, each at `rate`, every step.
import * as n from './sdk/as/wsNumeric';
export function onTick(): void {
  const answers = n.query(410);
  const emitters = answers > 0 ? n.reply(0) : 0, rate = answers > 1 ? n.reply(1) : 0, emitter = answers > 2 ? n.reply(2) : 0;
  if (n.input(7) < 1 || n.input(8) < 0.5) return;
  let count = 0;
  for (let k: f64 = 0; k < emitters && count < 4; k++) { n.effect(104, emitter + k, rate, 0, 0); count += 1; }
}
