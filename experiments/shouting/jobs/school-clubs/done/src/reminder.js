import { say } from './say.js';

export function reminderFor(club, language) {
  return say(language, 'reminder', {
    club: club.name,
    day: say(language, club.day),
    place: club.place,
    bring: say(language, club.bring)
  });
}

export function thanksFor(club, language) {
  return say(language, 'thanks', { club: club.name });
}
