/** The codes that work right now. `from` is what the goods have to be worth. */
export const CODES = {
  SPEND50: { from: 5000, discount: () => 1000 },
  TEN: { from: 0, discount: (goods) => Math.round(goods / 10) }
};

/** What a code takes off right now. Nothing if the goods are worth too little or the code is gone. */
export function discountFor(code, goods) {
  const rule = Object.hasOwn(CODES, code ?? '') ? CODES[code] : null;
  return rule && goods >= rule.from ? rule.discount(goods) : 0;
}
