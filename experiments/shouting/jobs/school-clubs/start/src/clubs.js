import { say } from './say.js';

// `years` is the youngest and the oldest age. `places` is how many children fit
// in, and `members` has the names of those who are in it. `open` says whether
// parents can still sign up. `day` and `bring` are keys in `words/`.
export const clubs = [
  { name: 'Chess', day: 'monday', place: 'Library', years: [7, 11], places: 3, members: ['Bo Lund', 'Cy Marsh'], price: 0, bring: 'water', open: true },
  { name: 'Football', day: 'monday', place: 'Field', years: [6, 9], places: 2, members: ['Di Voss', 'Ed Nair'], price: 25, bring: 'shoes', open: true },
  { name: 'Cooking', day: 'wednesday', place: 'Kitchen', years: [8, 11], places: 4, members: ['Bo Lund'], price: 30, bring: 'apron', open: true },
  { name: 'Drama', day: 'friday', place: 'Hall', years: [6, 11], places: 9, members: [], price: 15, bring: 'water', open: false }
];

export function clubList(clubs, language) {
  const lines = clubs.map((club) => {
    const day = say(language, club.day);
    const price = club.price ? say(language, 'price', { price: club.price }) : say(language, 'free');
    return `${club.name}: ${day}, ${price}, ${say(language, 'places', { count: club.places - club.members.length })}`;
  });
  return [say(language, 'hello'), ...lines].join('\n');
}
