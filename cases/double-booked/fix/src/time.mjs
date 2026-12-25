/** Do two stretches of time share any moment? */
export function overlaps(startA, endA, startB, endB) {
  return Date.parse(startA) < Date.parse(endB) && Date.parse(startB) < Date.parse(endA);
}

export function endsAfterStart(start, end) {
  return Date.parse(end) > Date.parse(start);
}
