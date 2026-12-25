import { daysBetween, weekDay } from './days.js';
import { tours } from './tours.js';

const SOONEST = 2;
const LATEST = 180;
const SCHOOL_NOTICE = 14;
const MOST_PEOPLE = 25;
const MOST_IN_TOWER = 12;
const TOWER_AGE = 8;
const CHILDREN_PER_ADULT = 10;

const PRICES = { adult: 14, child: 6, schoolChild: 4, otherLanguage: 35 };
const GROUP = 15;
const GROUP_PART = 0.9;
const CENTS = 2;

const people = (booking) => booking.adults + booking.children;

const checks = [
  [(booking) => !booking.name?.trim(), 'Your name is missing. Please fill it in.'],
  [(booking) => !/^\S+@\S+\.\S+$/.test(booking.email ?? ''), 'This email looks wrong. Please check it.'],
  [(booking) => !tours[booking.tour], 'We do not have this tour. Please pick another.'],
  [(booking) => tours[booking.tour] && !tours[booking.tour].languages.includes(booking.language), 'This tour has no guide in that language. Try English.'],
  [(booking, days) => days < SOONEST, `Please pick a day at least ${SOONEST} days from now.`],
  [(booking, days) => days > LATEST, `Please pick a day within ${LATEST} days from now.`],
  [(booking) => weekDay(booking.day) === 'Monday', 'We are closed on Mondays. Please pick another day.'],
  [(booking) => people(booking) > MOST_PEOPLE, `We take ${MOST_PEOPLE} people. Please book two tours.`],
  [(booking) => booking.tour === 'tower' && people(booking) > MOST_IN_TOWER, `The tower takes ${MOST_IN_TOWER} people. Please split your group.`],
  [(booking) => booking.tour === 'tower' && booking.children && booking.youngest < TOWER_AGE, `Tower children must be ${TOWER_AGE}. Try the highlights instead.`],
  [(booking) => booking.adults * CHILDREN_PER_ADULT < booking.children, `Please bring 1 adult for every ${CHILDREN_PER_ADULT} children.`],
  [(booking, days) => booking.school && days >= SOONEST && days < SCHOOL_NOTICE, `Schools book ${SCHOOL_NOTICE} days ahead. Please pick a later day.`]
];

export function errorsIn(booking, today) {
  const days = daysBetween(today, booking.day);
  return checks.filter(([isWrong]) => isWrong(booking, days)).map(([, message]) => message);
}

export function priceFor(booking) {
  const child = booking.school ? PRICES.schoolChild : PRICES.child;
  const full = booking.adults * PRICES.adult + booking.children * child;
  const tickets = people(booking) >= GROUP ? full * GROUP_PART : full;
  return tickets + (booking.language === 'English' ? 0 : PRICES.otherLanguage);
}

export function confirmationFor(booking) {
  const { title } = tours[booking.tour];
  return [
    `Hello ${booking.name}, we look forward to your visit.`,
    `Your tour is "${title}" in ${booking.language}, on ${weekDay(booking.day)} ${booking.day}.`,
    `You are coming with ${people(booking)} people, and the price is ${priceFor(booking).toFixed(CENTS)}.`,
    'Please bring this message, good shoes and a small bag.'
  ].join('\n');
}
