/** The folder without a slash at the end. The whole share, `/`, becomes empty text. */
const trimmed = (folder) => folder.replace(/\/+$/, '');

/** Is this path in the folder, or the folder itself? */
export function isInside(folder, path) {
  return `${trimmed(path)}/`.startsWith(`${trimmed(folder)}/`);
}

/** The path after its folder `from` has become `to`. Paths outside of `from` stay the same. */
export function movedPath(path, from, to) {
  return isInside(from, path) ? trimmed(to) + path.slice(trimmed(from).length) : path;
}
