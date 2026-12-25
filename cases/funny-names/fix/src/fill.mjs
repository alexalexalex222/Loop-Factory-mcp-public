/**
 * Put the values into the blanks of a template. Every blank is filled once: whatever a value
 * contains is printed, never read as another blank.
 */
export function fill(template, values) {
  return template.replaceAll(/\{\{(\w+)\}\}/g, (_, key) => (Object.hasOwn(values, key) ? values[key] ?? '' : ''));
}

const SAFE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Plain text, written so that a web page shows it as it was typed. */
export function forHtml(text) {
  return String(text ?? '').replaceAll(/[&<>"']/g, (sign) => SAFE[sign]);
}
