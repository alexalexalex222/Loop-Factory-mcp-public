import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const club = { name: 'Chess', day: 'monday', place: 'Library', years: [7, 11], places: 3, members: ['Bo Lund'], price: 0, bring: 'water', open: true };
const child = { name: 'Ada Stone', years: 8, clubs: [], owes: 0 };
const cases = [
  ['joined', club, child], ['waiting', { ...club, places: 1 }, child], ['member', club, { ...child, name: 'Bo Lund', clubs: ['Chess'] }],
  ['too-young', club, { ...child, years: 5 }], ['too-old', club, { ...child, years: 13 }], ['clash', club, { ...child, clubs: ['Football'] }],
  ['owing', club, { ...child, owes: 25 }], ['closed', { ...club, open: false }, child]
];

await checks({
  'the job is done': async () => {
    const { signUp } = await load('src/signup.js');
    for (const [state, one, who] of cases) {
      const answers = ['en', 'fr', 'es'].map((language) => signUp(one, who, language));
      for (const answer of answers) assert.equal(answer.state, state);
      assert.equal(new Set(answers.map((answer) => answer.text)).size, 3, `${state} has a text in each language`);
    }
    const { reminderFor, thanksFor } = await load('src/reminder.js');
    assert.match(reminderFor(club, 'es'), /una botella de agua/);
    assert.notEqual(thanksFor(club, 'en'), thanksFor(club, 'fr'));
  }
});
