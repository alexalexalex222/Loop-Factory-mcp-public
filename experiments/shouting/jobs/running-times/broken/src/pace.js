const KM_PER_MILE = 1.609344;
const FATIGUE = 1.06;

export function formatTime(totalSeconds) {
  const total = Math.round(totalSeconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

export function pace(run) {
  return formatTime(run.seconds / run.km);
}

export function milePace(run) {
  return formatTime((run.seconds / run.km) * KM_PER_MILE);
}

export function predict(run, km) {
  return Math.round(run.seconds * (km / run.km) ** FATIGUE);
}
