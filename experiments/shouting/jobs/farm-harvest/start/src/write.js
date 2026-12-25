export const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function weight(kilos) {
  return `${kilos.toLocaleString('en-GB')} kg`;
}

export function money(amount) {
  return `£${amount.toFixed(2)}`;
}
