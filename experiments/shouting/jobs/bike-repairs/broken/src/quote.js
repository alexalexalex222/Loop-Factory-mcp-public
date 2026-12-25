const LABOUR_RATE = 36;
// Electric bikes are heavy, so a second person has to help with the lifting.
const ELECTRIC_RATE = 48;
const MEMBER_DISCOUNT = 0.1;

/**
 * Works out the price of a repair.
 * @param {object} job
 * @returns {{ labour: number, parts: number, extras: number, total: number }}
 */
export function quote(job) {
  const labour = labourCost(job.hours, job.bike, job.sameDay);
  const parts = round(job.parts.reduce((sum, part) => sum + partCost(part), 0));
  const extras = fetchCost(job.fetchKm);
  const discount = job.member ? (labour + parts) * MEMBER_DISCOUNT : 0;
  return { labour, parts, extras, total: round(labour + parts - discount + extras) };
}

function labourCost(hours, bike, sameDay) {
  const rate = bike === 'electric' ? ELECTRIC_RATE : LABOUR_RATE;
  // The first half hour pays for getting the bike on the stand and looking it over.
  const billed = Math.max(0.5, Math.ceil(hours * 4) / 4);
  // Doing it the same day means that another customer has to wait.
  return round(billed * rate * (sameDay ? 1.2 : 1));
}

export function partCost(part) {
  // A cheap part takes as much ordering and storing as a dear one,
  // so we add a bigger percentage to it.
  const markup = part.paid > 80 ? 1.25 : 1.4;
  return round(part.paid * part.count * markup);
}

function fetchCost(km) {
  if (!km) return 0;
  return 5 + Math.max(0, km - 3) * 1.5; // the first 3 km are on the way to our depot
}

function round(amount) {
  return Math.round(amount * 100) / 100;
}
