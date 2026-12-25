import { textFor } from './texts.js';

export function outbox(lessons) {
  return lessons
    .filter((lesson) => lesson.texts)
    .sort(compareLessons)
    .map((lesson) => ({ phone: lesson.phone, text: textFor(lesson) }));
}

function compareLessons(a, b) {
  const billA = a.news === 'unpaid' ? 1 : 0;
  const billB = b.news === 'unpaid' ? 1 : 0;
  return billA - billB || `${a.day} ${a.time}`.localeCompare(`${b.day} ${b.time}`);
}
