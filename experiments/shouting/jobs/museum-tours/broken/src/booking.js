import { daysBetween, weekDay } from './days.js';
import { tours } from './tours.js';

export function errorsIn(booking, today) {
  const errors = [];
  const days = daysBetween(today, booking.day);
  const people = booking.adults + booking.children;
  if (!booking.name) errors.push('Your name is missing. Please tell us who is booking so we can find you on the day.');
  if (!booking.email?.includes('@')) errors.push('That email address does not look right. Please check it so we can send you the tickets.');
  const tour = tours[booking.tour];
  if (!tour) errors.push(`We do not have a tour called ${booking.tour}. Please choose one from the list.`);
  else if (!tour.languages.includes(booking.language)) errors.push(`This tour is not given in ${booking.language}. Please choose ${tour.languages.join(' or ')}.`);
  if (days < 2) errors.push('This day is too soon. Please choose a day that is at least 2 days from now.');
  if (days > 180) errors.push('This day is too far away. Please choose a day in the next 180 days.');
  if (weekDay(booking.day) === 'Monday') errors.push('We are closed on Mondays. Please choose another day of the week.');
  if (people > 25) errors.push('We can take at most 25 people on one tour. Please split your group into two bookings.');
  if (booking.tour === 'tower' && people > 12) errors.push('The tower tour is for at most 12 people. Please split your group.');
  if (booking.tour === 'tower' && booking.children > 0 && booking.youngest < 8) errors.push('Children under 8 cannot go up the tower. Please choose another tour.');
  if (booking.children > booking.adults * 10) errors.push('There must be at least 1 adult for every 10 children. Please bring more adults.');
  if (booking.school && days < 14) errors.push('Schools need to book at least 14 days ahead. Please choose a later day.');
  return errors;
}

export function priceFor(booking) {
  let price = booking.adults * 14 + booking.children * (booking.school ? 4 : 6);
  if (booking.adults + booking.children >= 15) price *= 0.9;
  if (booking.language !== 'English') price += 35;
  return Math.round(price * 100) / 100;
}

export function confirmationFor(booking) {
  const people = booking.adults + booking.children;
  return `Hello ${booking.name}! Your tour "${tours[booking.tour].title}" is booked for ${booking.day} for ${people} people. The price is ${priceFor(booking).toFixed(2)}. Please bring this message and good shoes.`;
}
