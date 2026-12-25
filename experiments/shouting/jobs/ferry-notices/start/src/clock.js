export function spoken(time) {
  const [hours, minutes] = time.split(':').map(Number);
  const half = hours < 12 ? 'am' : 'pm';
  const hour = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour}.${String(minutes).padStart(2, '0')} ${half}`;
}
