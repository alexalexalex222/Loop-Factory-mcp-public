/** What the app stores on the phone. */
export function toFile(reminders) {
  return JSON.stringify(reminders.map(({ title, due, every, step }) => ({ title, due, every, step })));
}

export function fromFile(text) {
  return JSON.parse(text).map(({ title, due, every, step = 1 }) => ({ title, due, every, step }));
}
