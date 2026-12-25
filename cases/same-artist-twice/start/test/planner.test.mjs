import test from 'node:test';
import assert from 'node:assert/strict';
import { planDay, planHour } from '../src/planner.mjs';

const songs = ['Low Tide', 'Paper Boats', 'Gulls', 'Foghorn'].map((title, i) => ({ title, artist: `Band ${i}` }));

test('every song is played', () => {
  assert.deepEqual(planHour(songs).map((song) => song.title).sort(), songs.map((song) => song.title).sort());
});

test('the sponsored song opens the hour', () => {
  const sponsored = { title: 'Anchor', artist: 'The Ropes', opens: true };
  assert.equal(planHour([...songs, sponsored])[0].title, 'Anchor');
});

test('a day has all its hours', () => {
  assert.deepEqual(planDay([songs, songs, []]).map((hour) => hour.length), [4, 4, 0]);
});
