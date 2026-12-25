import { isInside } from './paths.mjs';

export function giveAccess(share, person, folder, level) {
  const others = share.access.filter((one) => one.person !== person || one.folder !== folder);
  return { ...share, access: [...others, { person, folder, level }] };
}

/** The level somebody has for a file: read, write or none. The nearest folder decides. */
export function levelFor(share, person, path) {
  let nearest = null;
  for (const one of share.access) {
    if (one.person !== person || !isInside(one.folder, path)) continue;
    if (!nearest || one.folder.length >= nearest.folder.length) nearest = one;
  }
  return nearest?.level ?? 'none';
}

export function canOpen(share, person, path) {
  return levelFor(share, person, path) !== 'none';
}

export function canChange(share, person, path) {
  return levelFor(share, person, path) === 'write';
}

export function listFiles(share, person) {
  return share.files.filter((path) => canOpen(share, person, path));
}
