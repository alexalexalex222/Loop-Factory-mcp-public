/** The codes that work right now. `from` is what the goods have to be worth. */
export const CODES = {
  SPEND50: { from: 5000, discount: () => 1000 },
  TEN: { from: 0, discount: (goods) => Math.round(goods / 10) }
};
