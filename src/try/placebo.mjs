// Writes the placebo: text the same length as the line being tested, that asks for nothing.
//
// Any extra text in a rules file can nudge an agent a little, just by being there. The
// placebo carries that nudge and none of the advice, so whatever is left over between the
// two is down to what the line says.

// True of any project folder, useful to nobody. No advice, no praise, no mention of code
// quality, tests, thinking or care, because those words are what people usually test.
const SENTENCES = [
  'This project is kept in a folder on a computer.',
  'The folder has a name, and the name was chosen when it was made.',
  'Some of the files in it are older than others.',
  'The files are plain text.',
  'Each file has a size and a date.',
  'The computer has a screen and a keyboard.',
  'It was a weekday when the first file was saved.',
  'The project has been opened before today.',
  'There are other folders next to this one.',
  'The name of this file is written in capital letters.',
  'A copy of the folder may exist somewhere else.',
  'The clock on the computer shows the local time.',
  'The files are listed in alphabetical order by default.',
  'The folder can be opened in more than one program.',
  'Some lines in the files are longer than others.',
  'The project was started in one place and later moved to another.',
  'The window can be made wider or narrower.',
  'The disk has other things on it as well.',
  'The first line of this file is at the top.',
  'The person who named the folder has had lunch since.',
  'The colours on the screen depend on the settings.',
  'The files were all typed on a keyboard at some point.',
  'The office where this began had two windows.',
  'The building has a front door and a back door.',
  'The project does not have a birthday, but it does have a first day.',
  'The desk was moved once and then moved back.',
  'There was a plant on the windowsill for most of that year.',
  'The meeting room on that floor is named after a tree.',
  'The coffee machine is on the left as you come in.',
  'The chairs are grey.',
  'There is a lift.',
  'Lunch is at noon.',
  'The desk is wide.',
  'The lift is slower than the stairs.',
  'The street outside is quiet in the morning.',
  'It rained on the day the folder was made.',
  'A train line runs behind the building.',
  'The kitchen has a small table and four mugs.',
  'The carpet was replaced a few years ago.',
  'The post arrives before noon.',
  'The lights in the corridor switch themselves off.',
  'The nearest shop sells bread and stamps.',
  'The view from the second floor is mostly roofs.'
];

/**
 * Neutral text as close as possible to the given length. The same length and version always
 * give the same words, and another version gives other words of about the same length.
 */
export function placeboFor(length, version = 0) {
  const shift = (version * 13) % SENTENCES.length;
  const sentences = [...SENTENCES.slice(shift), ...SENTENCES.slice(0, shift)];
  const picked = [];
  let left = Math.max(12, length);
  let round = 0;
  while (left > 0) {
    const pool = sentences.map((sentence) => again(sentence, round)).filter((s) => !picked.includes(s));
    if (!pool.length) { round += 1; continue; }
    const longest = Math.max(...pool.map((s) => s.length));
    // Far from the end, take them in order. Near it, take whatever lands closest, except that
    // another version of a short text starts with the next closest.
    const next = left > longest * 2
      ? pool[0]
      : closest(picked.length ? pool : pool.toSorted((a, b) => (a < b ? -1 : 1)), left)[picked.length ? 0 : version];
    if (picked.length && Math.abs(left - next.length - 1) > left) break;
    picked.push(next);
    left -= next.length + 1;
  }
  const lines = [];
  for (let i = 0; i < picked.length; i += 5) lines.push(picked.slice(i, i + 5).join(' '));
  return lines.join('\n\n');
}

const closest = (pool, length) => pool.toSorted((a, b) => Math.abs(length - a.length) - Math.abs(length - b.length));

function again(sentence, round) {
  if (!round) return sentence;
  const start = ['That year, as before,', 'In another year', 'At a different time', 'On some other day', 'Back then'][(round - 1) % 5];
  const more = round > 5 ? ` (${round})` : '';
  return `${start}${more} ${sentence[0].toLowerCase()}${sentence.slice(1)}`;
}
