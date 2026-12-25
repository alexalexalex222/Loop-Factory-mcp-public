const PLAIN = { ø: 'o', ł: 'l', æ: 'ae', œ: 'oe', ß: 'ss', đ: 'd', ð: 'd', þ: 'th', ı: 'i' };

/** The address of a new recipe: its title in plain small letters, with dashes for spaces. */
export function addressFor(title) {
  const plain = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[øłæœßđðþı]/g, (letter) => PLAIN[letter]);
  return tidy(plain);
}

/**
 * How addresses were made before accents were handled. Recipes saved back then have no address
 * of their own in the file, and theirs are printed on cards. Do not change this one.
 */
export function firstAddressFor(title) {
  return tidy(title.toLowerCase());
}

function tidy(text) {
  const address = text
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
