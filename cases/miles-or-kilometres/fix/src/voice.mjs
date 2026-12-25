import { unitsOf } from './format.mjs';

/** What the voice in the headphones says when a run is over. */
export function spoken(run, settings) {
  const unit = unitsOf(settings);
  const far = Number((run.metres / unit.metres).toFixed(1));
  const minutes = Math.round(run.seconds / 60);
  const name = settings.name ? `Well done, ${settings.name}. ` : '';
  return `${name}You ran ${far} ${far === 1 ? unit.one : unit.many} in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
}
