/** One tape as a line. The old catalogue wrote down a length, like 12:40, and no minutes. */
export function line(tape) {
  const minutes = tape.minutes ?? tape.length?.split(':')[0] ?? '?';
  return `${tape.number}  ${tape.title} (${tape.speaker}, ${minutes} min)`;
}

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
