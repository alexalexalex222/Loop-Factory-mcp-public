/** Does the window above this bed have to be open? */
export function windowOpen(settings, bedName, temperature) {
  const bed = settings.beds.find((one) => one.name === bedName);
  const limit = bed && 'limit' in bed ? bed.limit : settings.limit;
  return limit !== null && temperature > limit;
}
