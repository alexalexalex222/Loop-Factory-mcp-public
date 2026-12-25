/**
 * How long a tape is, or null if nobody knows. The old catalogue wrote down a length, like
 * 12:40, and no minutes.
 */
export function minutesOf(tape) {
  return tape.minutes ?? (tape.length ? Number(tape.length.split(':')[0]) : null);
}

/** One tape as a line. */
export const line = (tape) => `${tape.number}  ${tape.title} (${tape.speaker}, ${minutesOf(tape) ?? '?'} min)`;

export default {
  about: 'all tapes',
  options: { json: 'flag' },
  run({ options, tapes, print }) {
    const found = [...tapes].sort((a, b) => a.number - b.number);
    if (options.json) return print(JSON.stringify(found));
    if (!found.length) return print('No tapes.');
    for (const tape of found) print(line(tape));
  }
};
