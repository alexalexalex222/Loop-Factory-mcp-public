import { climb, distance, pace, unitsOf } from './format.mjs';

export function runLine(run, settings) {
  const line = `${distance(run.metres, settings)} at ${pace(run.metres, run.seconds, settings)}`;
  return settings.showClimb === false ? line : `${line}, ${climb(run.climb, settings)} up`;
}

/** When was the runner at this distance? Between two points we draw a straight line. */
function secondsAt(points, metres) {
  const next = points.findIndex(([m]) => m >= metres);
  if (next <= 0) return points.at(next)[1];
  const [m1, s1] = points[next - 1];
  const [m2, s2] = points[next];
  return s1 + ((metres - m1) / (m2 - m1)) * (s2 - s1);
}

/** The pace of every full kilometre or mile, and of what is left at the end. */
export function splits(run, settings) {
  const unit = unitsOf(settings).metres;
  const rows = [];
  for (let i = 0; i * unit < run.metres; i += 1) {
    const from = i * unit;
    const to = Math.min((i + 1) * unit, run.metres);
    const seconds = secondsAt(run.points, to) - secondsAt(run.points, from);
    rows.push({ upTo: distance(to, settings), pace: pace(to - from, seconds, settings) });
  }
  return rows;
}
