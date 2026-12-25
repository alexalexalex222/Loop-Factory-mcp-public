/** What the app stores on the phone. `day` is missing in files from older versions. */
export function toFile(reminders) {
  return JSON.stringify(reminders.map(({ title, due, every, step, day }) => ({ title, due, every, step, day })));
}

export function fromFile(text) {
  return JSON.parse(text).map(({ title, due, every, step = 1, day }) => ({ title, due, every, step, day }));
}
