import { test } from 'node:test';
import assert from 'node:assert/strict';
import { journeys } from '../src/journeys.js';
import { lateJourneys } from '../src/lateness.js';

test('the latest train comes first and cancelled ones are left out', () => {
  const tickets = lateJourneys(journeys).map((journey) => journey.ticket);
  assert.deepEqual(tickets, ['A1057', 'A1042', 'A1061', 'A1043']);
});
