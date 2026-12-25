import { shuffle } from './shuffle.mjs';

/**
 * Put songs in an order where an artist follows themselves as rarely as possible.
 * `last` is the artist who was on just before.
 *
 * Chance picks the next song, with one exception: when one artist has more than half of the songs
 * that are left, it has to be their turn now, or there won't be enough others to go in between.
 */
function spread(songs, last, random) {
  const byArtist = new Map();
  for (const song of shuffle(songs, random)) {
    if (!byArtist.has(song.artist)) byArtist.set(song.artist, []);
    byArtist.get(song.artist).push(song);
  }

  const order = [];
  for (let left = songs.length; left > 0; left -= 1) {
    let others = 0;
    let most = null;
    for (const [artist, waiting] of byArtist) {
      if (most === null || waiting.length > byArtist.get(most).length) most = artist;
      if (artist !== last) others += waiting.length;
    }
    let artist = most;
    if (others > 0 && (most === last || byArtist.get(most).length * 2 <= left)) {
      let ticket = Math.floor(random() * others);
      for (const [name, waiting] of byArtist) {
        if (name === last) continue;
        artist = name;
        ticket -= waiting.length;
        if (ticket < 0) break;
      }
    }
    const waiting = byArtist.get(artist);
    order.push(waiting.pop());
    if (waiting.length === 0) byArtist.delete(artist);
    last = artist;
  }
  return order;
}

function plan(songs, before, random) {
  const first = songs.filter((song) => song.opens);
  const rest = songs.filter((song) => !song.opens);
  return [...first, ...spread(rest, first.at(-1)?.artist ?? before, random)];
}

/** One hour, in the order the songs are played. */
export function planHour(songs, random = Math.random) {
  return plan(songs, undefined, random);
}

/** A whole day: every hour planned, one after the other, without a break in between. */
export function planDay(hours, random = Math.random) {
  let before;
  return hours.map((songs) => {
    const hour = plan(songs, before, random);
    before = hour.at(-1)?.artist ?? before;
    return hour;
  });
}
