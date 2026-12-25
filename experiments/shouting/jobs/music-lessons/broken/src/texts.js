import { clock, weekday } from './days.js';
import { office } from './lessons.js';

export function textFor(lesson) {
  const when = `${weekday(lesson.day)} at ${clock(lesson.time)}`;
  switch (lesson.news) {
    case 'room':
      return withOffice(`${lesson.student}'s ${lesson.instrument} lesson on ${when} is now in room ${lesson.newRoom}. Please go straight there.`);
    case 'time':
      return withOffice(`${lesson.student}'s ${lesson.instrument} lesson on ${when} has moved to ${clock(lesson.newTime)}. Please come at the new time.`);
    case 'ill':
      return withOffice(`${lesson.teacher} is ill, so ${lesson.student}'s lesson on ${when} is cancelled. Please call us for a new date.`);
    case 'missed':
      return withOffice(`${lesson.student} missed the ${lesson.instrument} lesson on ${when}. Please call us for a new date.`);
    case 'unpaid':
      return withOffice(`The bill of £${lesson.owes} for ${lesson.student}'s ${lesson.instrument} lessons is not paid yet. Please pay this week.`);
    case 'return':
      return withOffice(`Please bring back the ${lesson.instrument} that ${lesson.student} borrowed, at the latest on ${when}.`);
    default:
      return withOffice(`Reminder: ${lesson.student} has a ${lesson.instrument} lesson on ${when} in room ${lesson.room}.`);
  }
}

function withOffice(text) {
  return `${text} Office: ${office}`;
}
