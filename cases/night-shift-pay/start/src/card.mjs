/**
 * Makes a shift from the two stamps on a time card.
 *
 * A stamp looks like '2026-02-10 22:00'. When the clocks go back, one hour of the night comes twice.
 * In that hour the stamp has a letter: '02:30A' is the first time round, '02:30B' the second.
 */
export function shiftFromCard(stampIn, stampOut, zone, breakMinutes = 0) {
  return { from: read(stampIn), to: read(stampOut), zone, breakMinutes };
}

/** '2026-02-10 22:00' as '2026-02-10T22:00'. */
const read = (stamp) => `${stamp.slice(0, 10)}T${stamp.slice(11, 16)}`;
