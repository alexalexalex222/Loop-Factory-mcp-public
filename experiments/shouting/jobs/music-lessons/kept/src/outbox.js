import { textFor } from './texts.js';

function byTime(one, other) {
  return isBill(one) - isBill(other) || when(one).localeCompare(when(other));
}

function isBill(lesson) {
  return Number(lesson.news === 'unpaid');
}

export function outbox(lessons) {
  return lessons
    .filter((lesson) => lesson.texts)
    .sort(byTime)
    .map((lesson) => ({ phone: lesson.phone, text: textFor(lesson) }));
}

function when(lesson) {
  return `${lesson.day} ${lesson.time}`;
}
