/**
 * Read a file from the office: one object per row, by column name.
 * Some programs put an invisible mark (a byte order mark) at the start of a file, and some end
 * their lines with \r\n. Neither is part of the data.
 */
export function readRows(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).filter((line) => line !== '');
  const columns = (lines.shift() ?? '').split(',');
  return lines.map((line) => {
    const cells = line.split(',');
    return Object.fromEntries(columns.map((column, i) => [column, cells[i]]));
  });
}
