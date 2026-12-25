import { CODES, discountFor } from './codes.mjs';

const DELIVERY = 490;
const FREE_DELIVERY_FROM = 4000;

export function createBasket(saved = {}) {
  const lines = (saved.lines ?? []).map((line) => ({ ...line }));
  let code = saved.code ?? null;

  function fail(name, message) {
    throw Object.assign(new Error(message), { code: name });
  }

  const goods = () => lines.reduce((sum, line) => sum + line.cents * line.count, 0);
  const discount = () => discountFor(code, goods());

  return {
    add({ id, name, cents }, count = 1) {
      const line = lines.find((other) => other.id === id);
      if (line) line.count += count;
      else lines.push({ id, name, cents, count });
    },

    setCount(id, count) {
      const at = lines.findIndex((line) => line.id === id);
      if (at === -1) fail('NOT_IN_BASKET', `${id} is not in the basket`);
      if (count > 0) lines[at].count = count;
      else lines.splice(at, 1);
    },

    useCode(typed) {
      const rule = CODES[typed] ?? fail('NO_SUCH_CODE', `We don't know the code ${typed}`);
      if (goods() < rule.from) fail('NOT_YET', 'There is not enough in the basket for this code');
      code = typed;
    },

    totals() {
      const left = goods() - discount();
      const delivery = lines.length === 0 || left >= FREE_DELIVERY_FROM ? 0 : DELIVERY;
      return { goods: goods(), discount: discount(), delivery, total: left + delivery };
    },

    save: () => ({ lines: lines.map((line) => ({ ...line })), code, discount: discount() })
  };
}
