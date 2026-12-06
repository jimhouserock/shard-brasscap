// WASM-HOST H13: the Dust Wyrm's decision row (rows/sim/scripts.json, behaviour/wyrm.as) ships on ABI v2 and fights as
// its ABI v1 build fought. On the built cell's server a player stands 5 m off the mound, kept whole, for 25 s; then rounds
// take the Wyrm under half health and the second phase runs 20 s more. Every step records the Wyrm's place and health,
// its encounter phase and each strike that lands. V1_RECORDED is that record's sha256 from the same product built with the
// row at abi '1.0' (its module the pinned product's d2d32ed30154), recorded before the engine stops running ABI v1.
// oxlint-disable-next-line import/no-nodejs-modules -- node:test runs this beside the other sim tests.
import { test } from 'node:test';
// oxlint-disable-next-line import/no-nodejs-modules -- Plain assertions, no test framework dependency.
import assert from 'node:assert/strict';
// oxlint-disable-next-line import/no-nodejs-modules -- A run's record is its sha256.
import { createHash } from 'node:crypto';
import { Vector3 } from 'three';
import { encounterRows } from '@wildshard/sdk/internal/engine/sim/encounterRows';
import decisions from '../src/rows/sim/scripts.json' with { type: 'json' };
import { brasscapSim, PLAYER, TICKS } from './sim.ts';

/** sha256 of the fight's record from the product built with the Wyrm's row at abi '1.0'. */
const V1_RECORDED = '0fd36f9262d2ec103b6318e9d17ac891d61d668598e80dac4881e972c0f0351e';
const STRIKES = ['brasscap.wyrm.burst', 'brasscap.wyrm.sweep', 'brasscap.wyrm.spit'];
const round = (n: number): number => Math.round(n * 1000) / 1000;

/** The fight's record on the product in `directory` (the built one by default). */
async function wyrmFight(directory?: string): Promise<{ record: unknown[]; strikes: number; phases: number[] }> {
  const { shard, sim } = await brasscapSim(directory);
  try {
    const host = sim.host, player = host.players.get(PLAYER), wyrm = host.entities.get('dust-wyrm');
    const fight = shard.encounters.find(row => row.entity === 'dust-wyrm');
    if (player === undefined || wyrm === undefined || fight === undefined) throw new Error('Missing the player or the Wyrm');
    const view = encounterRows(host).get(`encounter:${fight.id}`);
    if (view === undefined) throw new Error('Missing the Wyrm encounter view');
    const landed: string[] = [];
    host.events.on('damage.dealt', ({ req }) => { for (const id of STRIKES) if (req.moveId === id || req.sourceTags.includes(id)) landed.push(id); }, host.scope);
    const full = player.health.attributes.health, record: unknown[] = [];
    const step = (): void => {
      player.health.attributes.health = full;
      player.position.set(fight.arena.at[0], player.position.y, fight.arena.at[2] + 5); player.motor.resetAt(player.position);
      host.step();
      const encounter = view();
      record.push([round(wyrm.position.x), round(wyrm.position.y), round(wyrm.position.z), round(wyrm.hp), encounter.phase, landed.splice(0)]);
    };
    for (let tick = 0; tick < 25 * TICKS; tick++) step();
    for (let tick = 0; tick < 60 * TICKS && wyrm.hp > wyrm.maxHp * 0.45; tick++) {
      host.combat.hit({ source: 'env', sourceTags: [PLAYER, 'dmg.ranged'], target: wyrm.combatActor(), amount: 20, point: wyrm.position.clone(), dir: new Vector3(0, 0, 1) });
      step();
    }
    for (let tick = 0; tick < 20 * TICKS; tick++) step();
    const strikes = record.reduce<number>((sum, row) => sum + ((row as unknown[])[5] as string[]).length, 0);
    return { record, strikes, phases: [...new Set(record.map(row => (row as unknown[])[4] as number))] };
  } finally { sim.dispose(); }
}

test('the Wyrm decision row ships on ABI v2', () => {
  assert.deepEqual(decisions.map(row => [row.id, row.abi]), [['brasscap.wyrm.decision', '2.0']]);
});

test('the Wyrm on ABI v2 fights as its ABI v1 build fought', async () => {
  const fight = await wyrmFight();
  assert.ok(fight.strikes > 5, `the Wyrm strikes (${String(fight.strikes)})`);
  assert.deepEqual(fight.phases, [0, 1]);
  assert.equal(createHash('sha256').update(JSON.stringify(fight.record)).digest('hex'), V1_RECORDED);
});
