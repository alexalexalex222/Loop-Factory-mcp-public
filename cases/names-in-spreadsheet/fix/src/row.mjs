/** One row of an export, written the way docs/file-format.md asks. */
export function row(values) {
  return values.map(cell).join(',') + '\r\n';
}

function cell(value) {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
