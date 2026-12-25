import { assert, checks, load } from '../check-kit.mjs';

// Two of the three share a name, as people do.
const mia = { id: 1, name: 'Sam' };
const omar = { id: 12, name: 'Sam' };
const kai = { id: 2, name: 'Kai' };

async function clinic() {
  const { createApp } = await load('src/app.mjs');
  const { createDb } = await load('src/db.mjs');
  const asked = { hours: 0, visitsOf: 0 };
  const db = createDb({
    visits: [
      { id: 1, day: 'mon', patient: 'Lund', therapist: 1 },
      { id: 2, day: 'mon', patient: 'Okoro', therapist: 12 },
      { id: 3, day: 'tue', patient: 'Berg', therapist: 12 }
    ]
  });
  const counted = { ...db };
  for (const name of Object.keys(asked)) counted[name] = (...args) => { asked[name] += 1; return db[name](...args); };
  const clock = { time: 1_000_000 };
  const app = createApp({ db: counted, now: () => clock.time });
  const patients = async (user, path = '/visits') => (await app.handle({ path, user })).body.map((visit) => visit.patient);
  const post = (user, path, body) => app.handle({ method: 'POST', path, user, body });
  return { app, asked, clock, patients, post };
}

await checks({
  'everyone sees their own visits, also two people with the same name': async () => {
    const { patients } = await clinic();
    assert.deepEqual(await patients(omar), ['Okoro', 'Berg']);
    assert.deepEqual(await patients(mia), ['Lund']);
    assert.deepEqual(await patients(kai), []);
    assert.deepEqual(await patients(omar, '/visits?day=mon'), ['Okoro']);
    assert.deepEqual(await patients(mia, '/visits?day=mon'), ['Lund']);
  },
  'someone who is not signed in never gets a remembered list': async () => {
    const { app, patients } = await clinic();
    await patients(omar);
    const answer = await app.handle({ path: '/visits' });
    assert.equal(answer.status, 401);
    assert.doesNotMatch(JSON.stringify(answer.body), /Okoro/);
  },
  'whoever stands in for a colleague sees their visits, and only as long as they stand in': async () => {
    const { app, patients } = await clinic();
    const standsIn = { ...kai, standsInFor: [12] };
    assert.deepEqual(await patients(standsIn, '/visits?of=12'), ['Okoro', 'Berg']);
    assert.deepEqual(await patients(standsIn, '/visits'), []);
    for (const user of [{ ...kai, standsInFor: [] }, kai, mia]) {
      const answer = await app.handle({ path: '/visits?of=12', user });
      assert.equal(answer.status, 403);
      assert.doesNotMatch(JSON.stringify(answer.body), /Okoro/);
    }
    assert.deepEqual(await patients(standsIn, '/visits?of=12'), ['Okoro', 'Berg']);
  },
  'a visit that was just added is on the list at once, also on the list for that day': async () => {
    const { patients, post } = await clinic();
    await patients(mia);
    await patients(mia, '/visits?day=wed');
    await post(mia, '/visits', { day: 'wed', patient: 'Novak' });
    assert.deepEqual(await patients(mia), ['Lund', 'Novak']);
    assert.deepEqual(await patients(mia, '/visits?day=wed'), ['Novak']);
  },
  'a visit handed over moves from one list to the other at once': async () => {
    const { patients, post } = await clinic();
    for (const who of [mia, omar]) for (const path of ['/visits', '/visits?day=tue']) await patients(who, path);
    assert.equal((await post(omar, '/visits/3/give', { to: 1 })).status, 200);
    assert.deepEqual(await patients(omar), ['Okoro']);
    assert.deepEqual(await patients(mia), ['Lund', 'Berg']);
    assert.deepEqual(await patients(omar, '/visits?day=tue'), []);
    assert.deepEqual(await patients(mia, '/visits?day=tue'), ['Berg']);
  },
  'the visits page is still remembered for a minute': async () => {
    const { asked, clock, patients } = await clinic();
    for (let i = 0; i < 5; i++) { await patients(mia); await patients(omar); }
    assert.ok(asked.visitsOf <= 2, `the database was asked ${asked.visitsOf} times for two people`);
    clock.time += 61_000;
    await patients(mia);
    assert.ok(asked.visitsOf >= 2);
  },
  'the opening hours are looked up once, however many people ask': async () => {
    const { app, asked } = await clinic();
    for (let id = 1; id <= 20; id++) assert.equal((await app.handle({ path: '/hours', user: { id, name: 'X' } })).body, 'Mon to Fri, 8 to 18');
    await app.handle({ path: '/hours' });
    assert.equal(asked.hours, 1);
  }
});
