/** What stands in the box for the weekly goal. */
export function goalBox(settings) {
  return settings.weekGoal ? String(Number((settings.weekGoal / 1000).toFixed(2))) : '';
}

/** Somebody typed a weekly goal. An empty box means no goal. Returns the new settings. */
export function typeGoal(settings, typed) {
  const goal = Number(typed.replace(',', '.'));
  return { ...settings, weekGoal: goal > 0 ? goal * 1000 : null };
}
