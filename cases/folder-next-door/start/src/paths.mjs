/** Is this path in the folder, or the folder itself? */
export function isInside(folder, path) {
  return path.startsWith(folder);
}
