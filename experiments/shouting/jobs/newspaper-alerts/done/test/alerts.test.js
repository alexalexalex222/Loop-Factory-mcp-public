import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertFor } from '../src/alerts.js';
import { readers } from '../src/readers.js';
import { alertsFor } from '../src/send.js';
import { stories } from '../src/stories.js';

const [ana, bo] = readers;
const ids = (reader) => alertsFor(stories, reader).map((one) => one.id);

const parts = {
  election: /^POLITICS: Edda Marlowe is mayor/,
  match: /^SPORT: .* 3-2 /,
  road: /^TRAFFIC: The Quarry Bridge/,
  storm: /^WEATHER: Gusts of 104/,
  farewell: /^PEOPLE: Nell Arden/,
  court: /^COURTS: The ferry company/,
  school: /^SCHOOLS: Mill Lane School/,
  correction: /^CORRECTIONS: .* it is on Saturday$/
};

for (const story of stories) {
  test(`writes an alert: ${story.kind}`, () => {
    assert.match(alertFor(story), parts[story.kind]);
  });
}

test('a reader gets their sections, the most important first', () => {
  assert.deepEqual(ids({ ...bo, sections: ['sport', 'schools', 'courts'] }), ['a6', 'a2', 'a7']);
});

test('storms and roads go to everyone in the town', () => {
  assert.deepEqual(ids({ ...ana, sections: [] }), ['a4', 'a3']);
});

test('nothing is sent twice', () => {
  assert.deepEqual(ids({ ...bo, sent: ['a2'] }), []);
});

test('a reader gets 3 alerts at most', () => {
  assert.equal(ids(ana).length, 3);
});
