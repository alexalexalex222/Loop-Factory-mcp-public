/** Do two stretches of time share any moment? */
export function overlaps(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}
