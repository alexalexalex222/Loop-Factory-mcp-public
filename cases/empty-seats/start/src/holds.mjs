export const HOLD_FOR = 10 * 60 * 1000;

/** Every hold of one show, paid ones too. */
export function createHolds(now) {
  const holds = new Map();
  let nextId = 1;

  return {
    add(name, count) {
      const hold = { id: nextId++, name, count, until: now() + HOLD_FOR, paid: false };
      holds.set(hold.id, hold);
      return hold;
    },
    find: (id) => holds.get(id),
    remove: (id) => holds.delete(id),
    all: () => [...holds.values()]
  };
}
