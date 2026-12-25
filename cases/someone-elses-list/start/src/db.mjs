/** Stands in for the clinic's real database, which has the same functions and is slower. */
export function createDb({ hours = 'Mon to Fri, 8 to 18', visits = [] } = {}) {
  const rows = visits.map((visit) => ({ ...visit }));
  return {
    hours: async () => hours,
    visitsOf: async (therapist) => rows.filter((row) => row.therapist === therapist).map((row) => ({ ...row })),
    visit: async (id) => rows.find((row) => row.id === id) ?? null,
    async addVisit(visit) {
      const row = { id: rows.length + 1, ...visit };
      rows.push(row);
      return { ...row };
    },
    async giveVisit(id, therapist) {
      const row = rows.find((one) => one.id === id);
      row.therapist = therapist;
      return { ...row };
    }
  };
}
