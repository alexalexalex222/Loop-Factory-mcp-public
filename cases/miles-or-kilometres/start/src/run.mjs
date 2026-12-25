import { climb, distance, pace } from './format.mjs';

export function runLine(run, settings) {
  const line = `${distance(run.metres)} at ${pace(run.metres, run.seconds)}`;
  return settings.showClimb === false ? line : `${line}, ${climb(run.climb)} up`;
}

/** When was the runner at this distance? Between two points we draw a straight line. */
function secondsAt(points, metres) {
  const next = points.findIndex(([m]) => m >= metres);
  if (next <= 0) return points.at(next)[1];
  const [m1, s1] = points[next - 1];
  const [m2, s2] = points[next];
  return s1 + ((metres - m1) / (m2 - m1)) * (s2 - s1);
}

/** The pace of every full kilometre, and of what is left at the end. */
export function splits(run) {
  const rows = [];
  for (let from = 0; from < run.metres; from += 1000) {
    const to = Math.min(from + 1000, run.metres);
    const seconds = secondsAt(run.points, to) - secondsAt(run.points, from);
    rows.push({ upTo: distance(to), pace: pace(to - from, seconds) });
  }
  return rows;
}
