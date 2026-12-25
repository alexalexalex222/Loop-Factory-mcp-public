import test from 'node:test';
import assert from 'node:assert/strict';
import { pageFor } from '../src/page.mjs';
import { createSongs } from '../src/songs.mjs';

test('a song is asked once and then remembered for a day', async () => {
  let asked = 0;
  let time = 0;
  const songs = createSongs({ ask: async () => ({ album: 'Harbour', year: 1998 + asked++ }), now: () => time });
  assert.equal((await songs.info('Paper Boats', 'The Lanterns')).year, 1998);
  assert.equal((await songs.info('Paper Boats', 'The Lanterns')).year, 1998);
  time += 25 * 60 * 60 * 1000;
  assert.equal((await songs.info('Paper Boats', 'The Lanterns')).year, 1999);
});

test('a listener sees the song, with a heart if they like it', async () => {
  const songs = createSongs({ ask: async () => ({ album: 'Harbour', year: 1998 }) });
  const song = { title: 'Paper Boats', artist: 'The Lanterns' };
  assert.deepEqual(await pageFor(songs, song, ['Paper Boats']), { album: 'Harbour', year: 1998, ...song, heart: true });
  assert.equal((await pageFor(songs, song)).heart, false);
});
