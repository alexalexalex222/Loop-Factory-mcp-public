const trades = {
  gas: 'gas engineer',
  leak: 'plumber',
  lock: 'locksmith',
  heating: 'plumber',
  mould: 'builder',
  pests: 'pest controller',
  oven: 'electrician',
  key: 'locksmith'
};

export function tradeFor(kind) {
  return trades[kind] ?? 'caretaker';
}
