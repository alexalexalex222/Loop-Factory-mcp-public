import { createHolds, HOLD_FOR } from './holds.mjs';

export function createBoxOffice({ seats, now = Date.now }) {
  const holds = createHolds(now);

  function fail(code, message) {
    throw Object.assign(new Error(message), { code });
  }

  function basket(id) {
    const hold = holds.find(id) ?? fail('NO_SUCH_HOLD', `There is no hold ${id}`);
    if (hold.paid) fail('ALREADY_PAID', `Hold ${id} was already paid for`);
    return hold;
  }

  function seatsLeft() {
    return seats - holds.all().reduce((sum, hold) => sum + hold.count, 0);
  }

  return {
    seatsLeft,

    hold(name, count) {
      if (count > seatsLeft()) fail('SOLD_OUT', `There are only ${seatsLeft()} seats left`);
      return { ...holds.add(name, count) };
    },

    extend(id) {
      const hold = basket(id);
      hold.until = now() + HOLD_FOR;
      return { ...hold };
    },

    pay(id) {
      const hold = basket(id);
      hold.paid = true;
      return { name: hold.name, tickets: hold.count };
    },

    letGo(id) {
      holds.remove(basket(id).id);
    },

    report() {
      const count = (list) => list.reduce((sum, hold) => sum + hold.count, 0);
      return {
        sold: count(holds.all().filter((hold) => hold.paid)),
        held: count(holds.all().filter((hold) => !hold.paid)),
        free: seatsLeft()
      };
    },

    doorList() {
      return holds.all()
        .filter((hold) => hold.paid)
        .map((hold) => ({ name: hold.name, tickets: hold.count }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }
  };
}
