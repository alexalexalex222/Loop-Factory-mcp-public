import { unitsOf } from './format.mjs';

/** What stands in the box for the weekly goal, in the runner's own units. */
export function goalBox(settings) {
  return settings.weekGoal ? String(Number((settings.weekGoal / unitsOf(settings).metres).toFixed(2))) : '';
}

/** Somebody typed a weekly goal. An empty box means no goal. Returns the new settings. */
export function typeGoal(settings, typed) {
  const goal = Number(typed.replace(',', '.'));
  return { ...settings, weekGoal: goal > 0 ? goal * unitsOf(settings).metres : null };
}
