const LOWEST = 1;
const steps = [
  { from: 60, share: 1 },
  { from: 30, share: 0.5 },
  { from: 15, share: 0.25 }
];

export function refundFor(journey) {
  const amount = Math.round(journey.price * shareFor(journey) * 100) / 100;
  return amount < LOWEST ? 0 : amount;
}

function shareFor({ late, cancelled, travelled }) {
  if (cancelled && !travelled) return 1;
  return steps.find((step) => late >= step.from)?.share ?? 0;
}
