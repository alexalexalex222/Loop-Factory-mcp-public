/** Put the values into the blanks of a template. */
export function fill(template, values) {
  let text = template;
  for (const [key, value] of Object.entries(values)) {
    text = text.replaceAll(`{{${key}}}`, value ?? '');
  }
  return text.replaceAll(/\{\{\w+\}\}/g, '');
}
