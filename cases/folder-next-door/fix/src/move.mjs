import { movedPath } from './paths.mjs';

/** Move or rename a folder, with everything that belongs to it. */
export function moveFolder(share, from, to) {
  return {
    files: share.files.map((path) => movedPath(path, from, to)),
    access: share.access.map((one) => ({ ...one, folder: movedPath(one.folder, from, to) }))
  };
}
