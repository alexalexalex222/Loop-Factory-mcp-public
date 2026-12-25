/** The version of the settings that this program writes. */
export const VERSION = 3;

/** STEPS[1] turns version 1 into version 2, and so on. */
const STEPS = {
  // It was called `temperature`.
  1({ temperature, ...rest }) {
    return temperature === undefined ? rest : { ...rest, limit: temperature };
  },
  // The beds were { tomatoes: 28 }.
  2({ beds, ...rest }) {
    return { ...rest, beds: Object.entries(beds ?? {}).map(([name, limit]) => ({ name, limit })) };
  }
};

/** Settings of any version, the way this version writes them. Without `version` it is 1. */
export function upgrade({ version = 1, ...settings }) {
  if (version > VERSION) throw new Error('These settings come from a newer version. Please update first.');
  let upgraded = settings;
  for (let from = version; from < VERSION; from++) upgraded = STEPS[from](upgraded);
  return upgraded;
}
