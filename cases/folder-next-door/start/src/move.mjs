/** Move or rename a folder, with everything that belongs to it. */
export function moveFolder(share, from, to) {
  const moved = (path) => (path.startsWith(from) ? to + path.slice(from.length) : path);
  return {
    files: share.files.map(moved),
    access: share.access.map((one) => ({ ...one, folder: moved(one.folder) }))
  };
}
