const MINUTE = 60_000;

const clock = (text) => Date.parse(`${text}:00Z`);

/** How long somebody was here, without the break. */
export function minutesWorked(shift) {
  return (clock(shift.to) - clock(shift.from)) / MINUTE - (shift.breakMinutes ?? 0);
}

/** How much of a shift was night time, 23:00 to 06:00. */
export function nightMinutes(shift) {
  let minutes = 0;
  for (let time = clock(shift.from); time < clock(shift.to); time += MINUTE) {
    const hour = new Date(time).getUTCHours();
    if (hour >= 23 || hour < 6) minutes += 1;
  }
  return minutes;
}
