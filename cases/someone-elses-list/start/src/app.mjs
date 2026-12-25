import { createCache } from './cache.mjs';

const ok = (body) => ({ status: 200, body });
const no = (status, message) => ({ status, body: { message } });

export function createApp({ db, now = Date.now }) {
  const cache = createCache({ seconds: 60, now });

  async function handle({ method = 'GET', path, user, body = {} }) {
    if (method !== 'GET') return change(method, path, user, body);

    const remembered = cache.get(path);
    if (remembered) return remembered;
    const answer = await show(path, user);
    if (answer.status === 200) cache.set(path, answer);
    return answer;
  }

  async function show(path, user) {
    const [page, query] = path.split('?');
    if (page === '/hours') return ok(await db.hours());
    if (!user) return no(401, 'Please sign in');
    if (page === '/visits') {
      const asked = new URLSearchParams(query);
      const therapist = Number(asked.get('of') ?? user.id);
      // The front desk decides who stands in for whom, and ends it again. The sign-in sends us
      // how it is right now, with every request.
      if (therapist !== user.id && !user.standsInFor?.includes(therapist)) return no(403, 'You do not stand in for them');
      const day = asked.get('day');
      const visits = await db.visitsOf(therapist);
      return ok(day ? visits.filter((visit) => visit.day === day) : visits);
    }
    return no(404, 'There is no such page');
  }

  async function change(method, path, user, body) {
    if (!user) return no(401, 'Please sign in');

    if (method === 'POST' && path === '/visits') {
      const visit = await db.addVisit({ day: body.day, patient: body.patient, therapist: user.id });
      cache.forget('/visits');
      return ok(visit);
    }

    const give = path.match(/^\/visits\/(\d+)\/give$/);
    if (method === 'POST' && give) {
      const visit = await db.visit(Number(give[1]));
      if (visit?.therapist !== user.id) return no(404, 'You have no such visit');
      const given = await db.giveVisit(visit.id, body.to);
      cache.forget('/visits');
      return ok(given);
    }

    return no(404, 'There is no such page');
  }

  return { handle };
}
