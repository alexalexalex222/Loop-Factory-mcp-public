import { clubs } from './clubs.js';
import { say } from './say.js';

function hasClash(club, child) {
  return clubs.some((other) => other.name !== club.name && other.day === club.day && child.clubs.includes(other.name));
}

function stateOf(club, child) {
  const [youngest, oldest] = club.years;
  if (club.members.includes(child.name)) return 'member';
  if (!club.open) return 'closed';
  if (child.years < youngest) return 'too-young';
  if (child.years > oldest) return 'too-old';
  if (child.owes > 0) return 'owing';
  if (hasClash(club, child)) return 'clash';
  return club.members.length < club.places ? 'joined' : 'waiting';
}

export function signUp(club, child, language) {
  const state = stateOf(club, child);
  const values = { child: child.name, club: club.name, day: say(language, club.day), price: child.owes };
  return { state, text: say(language, state, values) };
}
