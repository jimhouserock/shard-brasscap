// Brasscap Mesa's gate (BM-4), a scene hook in the shape of Template 1's door.as, on ABI v2's numeric frame (WASM-HOST
// H13; its ABI v0 build is test/fixtures/gate.v0.as, which test/script-ports.test.ts runs beside it).
// The quest `brasscap.bandits` completes when the third camp falls; its onComplete scene `brasscap.gate.open` queues
// event 301. That sets shared field 101 `brasscap.gate.open` once, for good, and the target panel hides the gate door and
// drops its collider. Shared fields arrive sorted by id after the state counts: input 8 is 101.
// TEMPLATE-E2E TC-B7b: the lever by the gate (`brasscap.lever.use`, scene `brasscap.lever.pull`) queues event 302,
// which sets shared field 102 `brasscap.side-door.open` once, for good: the side door's mover slides up on it.
// State slot 0 is the side door's latch (the v0 module's `sideOpen` global). The build compiles it
// (`ctx.compileNumericScript`, generators/scripts.ts).
import * as n from './sdk/as/wsNumeric';
export function onTick(): void {
  const open = n.input(8);
  let opening = false, pulled = false;
  for (let i = 0; i < n.events(); i++) {
    const kind = n.eventType(i);
    if (kind == 301) opening = true; else if (kind == 302) pulled = true;
  }
  if (opening && open < 0.5) n.effect(5, 101, 1, 0, 0);
  if (pulled && n.state(0) == 0) { n.effect(5, 102, 1, 0, 0); n.setState(0, 1); }
}
