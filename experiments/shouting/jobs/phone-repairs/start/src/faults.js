const hours = { battery: 0.5, camera: 2, screen: 1, water: 4 };

export function hoursFor(fault) {
  return hours[fault];
}
