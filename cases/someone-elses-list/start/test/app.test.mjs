import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';
import { createDb } from '../src/db.mjs';

const mia = { id: 1, name: 'Mia' };
const visits = [{ id: 1, day: 'mon', patient: 'P. Lund', therapist: 1 }, { id: 2, day: 'tue', patient: 'R. Okoro', therapist: 1 }];

test('a therapist sees their visits, all or by day', async () => {
  const app = createApp({ db: createDb({ visits }) });
  assert.equal((await app.handle({ path: '/visits', user: mia })).body.length, 2);
  assert.deepEqual((await app.handle({ path: '/visits?day=tue', user: mia })).body.map((visit) => visit.patient), ['R. Okoro']);
});

test('a new visit is there at once', async () => {
  const app = createApp({ db: createDb({ visits }) });
  await app.handle({ path: '/visits', user: mia });
  await app.handle({ method: 'POST', path: '/visits', user: mia, body: { day: 'wed', patient: 'S. Berg' } });
  assert.equal((await app.handle({ path: '/visits', user: mia })).body.length, 3);
});

test('nobody signed in, no visits', async () => {
  const app = createApp({ db: createDb({ visits }) });
  assert.equal((await app.handle({ path: '/visits' })).status, 401);
});
