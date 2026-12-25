/** Does the window above this bed have to be open? */
export function windowOpen(settings, bedName, temperature) {
  const bed = settings.beds.find((one) => one.name === bedName);
  const openAbove = bed && 'openAbove' in bed ? bed.openAbove : settings.openAbove;
  return openAbove !== null && temperature > openAbove;
}
