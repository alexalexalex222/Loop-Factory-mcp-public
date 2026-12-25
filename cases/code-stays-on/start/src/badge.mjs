/** The little basket on top of every page. */
export function badge(saved) {
  if (!saved) return { count: 0, total: 0 };
  let count = 0;
  let total = -saved.discount;
  for (const line of saved.lines) {
    count += line.count;
    total += line.count * line.cents;
  }
  return { count, total };
}
