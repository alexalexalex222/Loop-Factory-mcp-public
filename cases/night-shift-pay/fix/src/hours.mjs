import { endOf, startOf, wallClock } from './clock.mjs';

const MINUTE = 60_000;

/** How long somebody was really here, without the break. */
export function minutesWorked(shift) {
  return (endOf(shift) - startOf(shift)) / MINUTE - (shift.breakMinutes ?? 0);
}

/** How much of a shift was night time, 23:00 to 06:00 by the clock on the wall. */
export function nightMinutes(shift) {
  const end = endOf(shift);
  let minutes = 0;
  for (let time = startOf(shift); time < end; time += MINUTE) {
    const hour = Number(wallClock(time, shift.zone).slice(11, 13));
    if (hour >= 23 || hour < 6) minutes += 1;
  }
  return minutes;
}
