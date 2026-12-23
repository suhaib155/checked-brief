import test from 'node:test';
import assert from 'node:assert/strict';
import { build, SOURCES } from '../supabase/functions/brief/engine.ts';
import { readings, hist, spoil, pack, NOW } from './readings.js';

const run = (rs, last = null) => build(rs, NOW, { hist, last, prevHash: null, seq: 1 });
const good = run(readings()), last = pack(good);

test('eight good sources all pass, and every number in the drafts is known', () => {
  assert.equal(good.passed, 8);
  assert.deepEqual(good.alerts, []);
  assert.deepEqual([good.guard.unknown, good.guard.words], [[], []]);
  assert.match(good.drafts.telegram, /\$48,094/);
});

for (const id of Object.keys(SOURCES)) for (const fault of ['down', 'old', 'wrong']) {
  test(`${id}, ${fault}: caught, told to the owner, and the drafts stay clean`, () => {
    const d = run(spoil(readings(), id, fault), last);
    assert.equal(d.sources[id].pass, false);
    assert.ok(d.alerts.length >= 1);
    assert.deepEqual([d.guard.unknown, d.guard.words], [[], []]);
    assert.ok(d.lines.some(l => l.text), 'the brief still goes out');
  });
}

test('prices move to the backup source when the main one fails', () => {
  const d = run(spoil(readings(), 'oracle', 'down'), last);
  assert.equal(d.lines.find(l => l.id === 'btc').status, 'backup');
  assert.equal(d.lines.find(l => l.id === 'btc').big, '$48,201');
});

test('a source with no earlier reading is held, never guessed', () => {
  const d = run(spoil(readings(), 'mood', 'down'), null);
  assert.equal(d.lines.find(l => l.id === 'mood').status, 'held');
  assert.doesNotMatch(d.drafts.telegram, /Fear and Greed/);
});

test('the same readings always give the same brief', () => assert.equal(run(readings()).canon, run(readings()).canon));
