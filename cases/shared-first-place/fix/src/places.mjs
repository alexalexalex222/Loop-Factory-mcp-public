/** Gives places to a sorted list. Rows with the same value share one, and the next place is left out. */
export function withPlaces(rows, valueOf) {
  let place = 0;
  return rows.map((row, i) => {
    if (i === 0 || valueOf(row) !== valueOf(rows[i - 1])) place = i + 1;
    return { place, ...row };
  });
}
