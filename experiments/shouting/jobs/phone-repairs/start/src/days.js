export function spoken(date) {
  const parts = { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' };
  return new Date(date).toLocaleDateString('en-GB', parts).replace(',', '');
}

export function isOpen(date) {
  return ![0, 6].includes(new Date(date).getUTCDay());
}
