import { parseLine } from './line.mjs';

/** Read a settings file: { room: { key: value } }. The whole house is the room ''. */
export function readSettings(text) {
  const settings = { '': {} };
  let room = '';
  for (const line of text.split(/\r?\n/)) {
    const found = parseLine(line);
    if (found.kind === 'room') {
      room = found.name;
      settings[room] ??= {};
    }
    if (found.kind === 'setting') {
      // Before a file could have rooms, a line said which one it was for: kitchen.volume = 7
      const [, owner, key] = (room === '' && found.key.match(/^(\w+)\.(.+)$/)) || [null, room, found.key];
      settings[owner] ??= {};
      settings[owner][key] = found.value;
    }
  }
  return settings;
}

/** The text of the file with one setting changed or added. */
export function changeSetting(text, room, key, value) {
  const settings = readSettings(text);
  settings[room] ??= {};
  settings[room][key] = String(value);
  return write(settings);
}

/** The text of the file without one setting. */
export function removeSetting(text, room, key) {
  const settings = readSettings(text);
  if (settings[room]) delete settings[room][key];
  return write(settings);
}

function write(settings) {
  let text = '';
  for (const [room, values] of Object.entries(settings)) {
    if (room) text += `[${room}]\n`;
    for (const [key, value] of Object.entries(values)) text += `${key} = ${value}\n`;
  }
  return text;
}
