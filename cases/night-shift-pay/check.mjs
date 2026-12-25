import { assert, checks, load } from '../check-kit.mjs';

const pay = async (from, to, zone, more) => (await load('src/pay.mjs')).payFor({ from, to, zone, ...more }, 2000);
const rest = async (to, from, zone) => (await load('src/rest.mjs')).enoughRest(
  { from: `${to.slice(0, 10)}T12:00`, to, zone }, { from, to: `${from.slice(0, 10)}T15:00`, zone });

const card = async (...stamps) => (await load('src/card.mjs')).shiftFromCard(...stamps);
const paid = async (...stamps) => (await load('src/pay.mjs')).payFor(await card(...stamps), 2000);

const Berlin = 'Europe/Berlin';
const NewYork = 'America/New_York';
const Sydney = 'Australia/Sydney';

await checks({
  'Nadia is paid for the 7 hours she was here': async () =>
    assert.equal((await pay('2026-03-28T22:00', '2026-03-29T06:00', Berlin)).minutes, 420),
  'the same shift in October is 9 hours': async () =>
    assert.equal((await pay('2026-10-24T22:00', '2026-10-25T06:00', Berlin)).minutes, 540),
  'the extra for night time counts real hours too': async () => {
    assert.deepEqual(await pay('2026-03-28T22:00', '2026-03-29T06:00', Berlin), { minutes: 420, nightMinutes: 360, cents: 17000 });
    assert.deepEqual(await pay('2026-10-24T22:00', '2026-10-25T06:00', Berlin, { breakMinutes: 30 }), { minutes: 510, nightMinutes: 480, cents: 21000 });
  },
  'New York and Sydney change their clocks on other days': async () => {
    assert.equal((await pay('2026-03-07T22:00', '2026-03-08T06:00', NewYork)).minutes, 420);
    assert.equal((await pay('2026-10-31T22:00', '2026-11-01T06:00', NewYork)).minutes, 540);
    assert.equal((await pay('2026-03-28T22:00', '2026-03-29T06:00', NewYork)).minutes, 480);
    assert.equal((await pay('2026-04-04T22:00', '2026-04-05T06:00', Sydney)).minutes, 540);
    assert.equal((await pay('2026-10-03T22:00', '2026-10-04T06:00', Sydney)).minutes, 420);
  },
  'a shift that ends just before the change is not touched by it': async () => {
    assert.equal((await pay('2026-03-28T17:00', '2026-03-29T01:30', Berlin)).minutes, 510);
    assert.equal((await pay('2026-10-24T17:00', '2026-10-25T01:30', Berlin)).minutes, 510);
  },
  'an ordinary night is paid as before': async () =>
    assert.deepEqual(await pay('2026-07-10T22:00', '2026-07-11T06:00', Berlin), { minutes: 480, nightMinutes: 420, cents: 19500 }),
  'the hour that comes twice in October is told apart by the letter on the time card': async () => {
    assert.deepEqual(await paid('2026-10-24 22:00', '2026-10-25 02:30A', Berlin), { minutes: 270, nightMinutes: 210, cents: 10750 });
    assert.deepEqual(await paid('2026-10-24 22:00', '2026-10-25 02:30B', Berlin), { minutes: 330, nightMinutes: 270, cents: 13250 });
    assert.equal((await paid('2026-10-25 02:30A', '2026-10-25 08:00', Berlin)).minutes, 390);
    assert.equal((await paid('2026-10-25 02:30B', '2026-10-25 08:00', Berlin)).minutes, 330);
    assert.equal((await paid('2026-10-31 20:00', '2026-11-01 01:15B', NewYork)).minutes, 375);
  },
  'a time card of an ordinary day works as before': async () => {
    assert.equal((await paid('2026-07-10 22:00', '2026-07-11 06:00', Berlin, 30)).minutes, 450);
    assert.equal((await paid('2026-10-24 22:00', '2026-10-25 06:00', Berlin)).minutes, 540);
  },
  'rest between two shifts is counted in real hours': async () => {
    assert.equal(await rest('2026-03-28T20:00', '2026-03-29T07:00', Berlin), false);
    assert.equal(await rest('2026-03-28T20:00', '2026-03-29T08:00', Berlin), true);
    assert.equal(await rest('2026-10-24T20:00', '2026-10-25T06:00', Berlin), true);
  }
});
