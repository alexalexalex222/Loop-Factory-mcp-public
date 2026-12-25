const LATE_FROM = 5;

export function lateJourneys(journeys) {
  return journeys
    .filter((journey) => !journey.cancelled && journey.late >= LATE_FROM)
    .toSorted((one, other) => other.late - one.late);
}
