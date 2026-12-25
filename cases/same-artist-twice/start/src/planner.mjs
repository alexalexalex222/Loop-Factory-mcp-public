import { shuffle } from './shuffle.mjs';

/** One hour, in the order the songs are played. */
export function planHour(songs, random = Math.random) {
  const first = songs.filter((song) => song.opens);
  const rest = songs.filter((song) => !song.opens);
  return [...first, ...shuffle(rest, random)];
}

/** A whole day: every hour planned, one after the other. */
export function planDay(hours, random = Math.random) {
  return hours.map((songs) => planHour(songs, random));
}
