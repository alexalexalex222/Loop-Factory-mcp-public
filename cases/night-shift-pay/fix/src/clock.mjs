const DAY = 86_400_000;
const formats = new Map();

function format(zone) {
  if (!formats.has(zone)) {
    formats.set(zone, new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
    }));
  }
  return formats.get(zone);
}

/** What the clock on the wall in `zone` says at a real moment, as text. */
export function wallClock(moment, zone) {
  const part = Object.fromEntries(format(zone).formatToParts(moment).map(({ type, value }) => [type, value]));
  return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}`;
}

/**
 * The real moment at which the clock on the wall in `zone` said `text`. When the clocks go back it
 * says some times twice, and `second` asks for the later one.
 */
function moment(text, zone, second = false) {
  const plain = Date.parse(`${text}:00Z`);
  const ahead = (time) => Date.parse(`${wallClock(time, zone)}:00Z`) - time;
  const before = plain - ahead(plain - DAY);
  const after = plain - ahead(plain + DAY);
  const fits = [before, after].filter((time) => wallClock(time, zone) === text);
  return (second ? fits.at(-1) : fits[0]) ?? after;
}

export const startOf = (shift) => moment(shift.from, shift.zone, shift.fromSecond);
export const endOf = (shift) => moment(shift.to, shift.zone, shift.toSecond);
