export const prices = [
  { scoops: 1, pence: 220 },
  { scoops: 2, pence: 380 },
  { scoops: 3, pence: 510 }
];

export function pounds(pence) {
  return `£${(pence / 100).toFixed(2)}`;
}
