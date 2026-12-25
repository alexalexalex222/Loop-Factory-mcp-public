export function sumBy(rows, field) {
  const sums = new Map();
  for (const row of rows) {
    sums.set(row[field], (sums.get(row[field]) || 0) + row.kg);
  }
  return [...sums].toSorted((left, right) => right[1] - left[1]);
}

export function total(rows) {
  return rows.reduce((sum, row) => sum + row.kg, 0);
}
