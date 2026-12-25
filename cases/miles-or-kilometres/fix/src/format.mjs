const UNITS = {
  km: { metres: 1000, short: 'km', one: 'kilometre', many: 'kilometres', climb: { metres: 1, short: 'm' } },
  mi: { metres: 1609.344, short: 'mi', one: 'mile', many: 'miles', climb: { metres: 0.3048, short: 'ft' } }
};

/** The units a runner wants to see. Kilometres, unless they picked something else. */
export const unitsOf = (settings) => UNITS[settings?.units] ?? UNITS.km;

/** 307.4 seconds is '5:07'. */
export function clock(seconds) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function distance(metres, settings) {
  const unit = unitsOf(settings);
  return `${(metres / unit.metres).toFixed(2)} ${unit.short}`;
}

export function pace(metres, seconds, settings) {
  const unit = unitsOf(settings);
  return `${clock(seconds / (metres / unit.metres))} /${unit.short}`;
}

export function climb(metres, settings) {
  const unit = unitsOf(settings).climb;
  return `${Math.round(metres / unit.metres)} ${unit.short}`;
}
