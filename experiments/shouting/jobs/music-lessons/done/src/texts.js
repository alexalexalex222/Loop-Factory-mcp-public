import { clock, weekday } from './days.js';
import { office } from './lessons.js';

const news = { none, room, time, ill, missed, unpaid, return: bringBack };

function bringBack({ student, instrument, day }) {
  return `${student} has our ${instrument}. Bring it back on ${weekday(day)}`;
}

function ill({ teacher }) {
  return `${teacher} is ill, so no lesson. Call us for a new day`;
}

function missed() {
  return 'you missed your lesson. Call us for a new day';
}

function none({ day, time: start, room: door }) {
  return `come on ${weekday(day)} at ${clock(start)}, room ${door}`;
}

function room({ day, time: start, newRoom }) {
  return `go to room ${newRoom} on ${weekday(day)} at ${clock(start)}`;
}

export function textFor(lesson) {
  const about = lesson.news === 'return' ? '' : `${lesson.student}, ${lesson.instrument}: `;
  return `${about}${news[lesson.news](lesson)}. ${office}`;
}

function time({ day, newTime }) {
  return `new time on ${weekday(day)}, come at ${clock(newTime)}`;
}

function unpaid({ owes }) {
  return `${owes} pounds not paid. Please pay this week`;
}
