export const highest = (readings, field) => Math.max(...readings.map((one) => one[field]));

export const lowest = (readings, field) => Math.min(...readings.map((one) => one[field]));

export const total = (readings, field) => readings.reduce((sum, one) => sum + one[field], 0);
