export function hourText(hour) {
  if (hour === 0) return 'midnight';
  if (hour === 12) return 'noon';
  return hour < 12 ? `${hour} am` : `${hour - 12} pm`;
}

export function degreesText(degrees) {
  return `${Math.round(degrees)}°C`;
}
