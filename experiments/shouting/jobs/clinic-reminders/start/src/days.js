const weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function spokenDay(day) {
  const date = new Date(day);
  return `${weekDays[date.getUTCDay()]} ${date.getUTCDate()} ${months[date.getUTCMonth()]}`;
}

export function spokenTime(time) {
  const [hours, minutes] = time.split(':');
  const hour = Number(hours);
  if (hour < 12) return `${hour}.${minutes} am`;
  if (hour === 12) return `12.${minutes} pm`;
  return `${hour - 12}.${minutes} pm`;
}
