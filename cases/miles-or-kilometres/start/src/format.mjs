const KM = 1000;

/** 307.4 seconds is '5:07'. */
export function clock(seconds) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export const distance = (metres) => `${(metres / KM).toFixed(2)} km`;

export const pace = (metres, seconds) => `${clock(seconds / (metres / KM))} /km`;

export const climb = (metres) => `${Math.round(metres)} m`;
