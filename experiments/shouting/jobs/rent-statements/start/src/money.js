export function money(amount) {
  const sign = amount < 0 ? '-' : '';
  return `${sign}£${Math.abs(amount).toFixed(2)}`;
}

export function shortDay(day) {
  const [year, month, date] = day.split('-').map(Number);
  return `${date}/${month}/${year}`;
}
