export function yearText(year) {
  return year < 0 ? `${-year} BC` : String(year);
}

export function century(year) {
  const number = Math.ceil(Math.abs(year) / 100);
  return year < 0 ? `century ${number} BC` : `century ${number}`;
}
