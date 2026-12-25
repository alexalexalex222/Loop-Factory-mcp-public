/** What the voice in the headphones says when a run is over. */
export function spoken(run, settings) {
  const km = Number((run.metres / 1000).toFixed(1));
  const minutes = Math.round(run.seconds / 60);
  const name = settings.name ? `Well done, ${settings.name}. ` : '';
  return `${name}You ran ${km} ${km === 1 ? 'kilometre' : 'kilometres'} in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
}
