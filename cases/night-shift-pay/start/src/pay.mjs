import { minutesWorked, nightMinutes } from './hours.mjs';

const NIGHT_EXTRA = 0.25;

export function payFor(shift, centsPerHour) {
  const minutes = minutesWorked(shift);
  const night = nightMinutes(shift);
  const cents = Math.round(((minutes + night * NIGHT_EXTRA) * centsPerHour) / 60);
  return { minutes, nightMinutes: night, cents };
}
