/** Counts the flowers in the shop. */
export function createShelf(counts) {
  const left = new Map(Object.entries(counts));

  return {
    count: (flower) => left.get(flower) ?? 0,

    take(lines) {
      const short = lines.find((line) => (left.get(line.flower) ?? 0) < line.count);
      if (short) throw Object.assign(new Error(`Not enough ${short.flower}`), { code: 'NOT_ENOUGH' });
      for (const line of lines) left.set(line.flower, left.get(line.flower) - line.count);
    },

    putBack(lines) {
      for (const line of lines) left.set(line.flower, (left.get(line.flower) ?? 0) + line.count);
    }
  };
}
