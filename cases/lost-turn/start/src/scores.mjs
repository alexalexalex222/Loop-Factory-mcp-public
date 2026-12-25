/** The points board. Whoever has the most points is on top. */
export function createScores(names) {
  const points = new Map(names.map((name) => [name, 0]));

  return {
    add(name) {
      if (!points.has(name)) points.set(name, 0);
    },
    give(name, more) {
      points.set(name, points.get(name) + more);
    },
    list: () => [...points]
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
  };
}
