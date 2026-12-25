// Electric bikes are heavy and need two people.
const HOUR = { normal: 36, electric: 48 };
const STEP = 0.25;
// Pays for the stand and the first look.
const LEAST_HOURS = 0.5;
// Somebody else has to wait for this one.
const SAME_DAY = 1.2;

const DEAR_FROM = 80;
// Cheap parts take as much work as dear ones.
const MARKUP = { cheap: 1.4, dear: 1.25 };

const FETCH = 5;
const FETCH_KM = 1.5;
// This far is on the way to our depot.
const FREE_KM = 3;

const MEMBER = 0.9;

export function quote(job) {
  const labour = labourOf(job);
  const parts = round(job.parts.reduce((sum, part) => sum + partPrice(part), 0));
  const extras = fetching(job.fetchKm);
  const share = job.member ? MEMBER : 1;
  return { labour, parts, extras, total: round((labour + parts) * share + extras) };
}

export function partPrice({ paid, count }) {
  return round(paid * count * (paid > DEAR_FROM ? MARKUP.dear : MARKUP.cheap));
}

function labourOf({ hours, bike, sameDay }) {
  const steps = Math.max(LEAST_HOURS, Math.ceil(hours / STEP) * STEP);
  return round(steps * HOUR[bike] * (sameDay ? SAME_DAY : 1));
}

function fetching(km) {
  return km ? round(FETCH + Math.max(0, km - FREE_KM) * FETCH_KM) : 0;
}

function round(amount) {
  return Math.round(amount * 100) / 100;
}
