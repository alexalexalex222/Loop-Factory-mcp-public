import { distance } from './format.mjs';

/** The week so far. `settings.weekGoal` is in metres. */
export function weekLine(runs, settings) {
  const metres = runs.reduce((sum, run) => sum + run.metres, 0);
  const line = `${distance(metres)} this week`;
  if (!settings.weekGoal) return line;
  const left = settings.weekGoal - metres;
  return left > 0 ? `${line}, ${distance(left)} to go` : `${line}, goal reached`;
}
