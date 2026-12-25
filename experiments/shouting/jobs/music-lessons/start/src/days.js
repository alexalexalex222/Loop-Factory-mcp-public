const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function clock(time) {
  const [hours, minutes] = time.split(':').map(Number);
  const hour = hours % 12 || 12;
  return `${hour}.${String(minutes).padStart(2, '0')}`;
}

export function weekday(date) {
  return names[new Date(`${date}T12:00:00Z`).getUTCDay()];
}
