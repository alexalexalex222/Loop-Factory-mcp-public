import { remember } from './remember.mjs';

const DAY = 24 * 60 * 60 * 1000;

/** What we know about songs. `ask` is the song service. */
export function createSongs({ ask, now = Date.now }) {
  const same = (...words) => JSON.stringify(words.map((word) => String(word).trim().toLowerCase()));
  const info = remember(ask, { ms: DAY, now, same });

  return {
    /** { album, year } of a song, or null if nobody knows it. */
    info: (title, artist) => info(title, artist)
  };
}
