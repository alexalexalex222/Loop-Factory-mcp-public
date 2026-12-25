/** The address of a recipe: its title in small letters, with dashes for spaces. */
export function addressFor(title) {
  const address = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-|-$/g, '');
  return address || 'recipe';
}

/** The same address, or the next free one: soup, soup-2, soup-3. */
export function freeAddress(address, isTaken) {
  if (!isTaken(address)) return address;
  let number = 2;
  while (isTaken(`${address}-${number}`)) number += 1;
  return `${address}-${number}`;
}
