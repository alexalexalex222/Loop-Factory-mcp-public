const MINIMUM = 1;

export function refundFor(journey) {
  let share = 0;
  if (journey.cancelled && !journey.travelled) share = 1;
  else if (journey.late >= 60) share = 1;
  else if (journey.late >= 30) share = 0.5;
  else if (journey.late >= 15) share = 0.25;
  const amount = Math.round(journey.price * share * 100) / 100;
  return amount < MINIMUM ? 0 : amount;
}
