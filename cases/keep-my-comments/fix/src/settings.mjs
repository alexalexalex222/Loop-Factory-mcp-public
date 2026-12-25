import { parseLine } from './line.mjs';

/** Read a settings file: { room: { key: value } }. The whole house is the room ''. */
export function readSettings(text) {
  const settings = { '': {} };
  for (const { room, found, setting } of walk(text)) {
    if (found.kind === 'room') settings[room] ??= {};
    if (setting) (settings[setting.room] ??= {})[setting.key] = found.value;
  }
  return settings;
}

/** The text of the file with one setting changed or added. Every other line stays as it is. */
export function changeSetting(text, room, key, value) {
  const lines = walk(text);
  const line = lines.findLast((one) => isSetting(one, room, key));
  if (line) {
    line.text = withValue(line.text, String(value));
    return join(lines);
  }

  const ending = lines.find((one) => one.ending)?.ending ?? '\n';
  const added = { text: `${key} = ${value}`, ending };
  // The last line of the room that says something. Blank lines before the next room stay there.
  let after = lines.findLastIndex((one) => one.room === room && one.found.kind !== 'empty');
  if (after === -1 && room !== '') {
    endLastLine(lines, ending);
    if (lines.length) lines.push({ text: '', ending });
    lines.push({ text: `[${room}]`, ending });
    after = lines.length - 1;
  }
  if (after === lines.length - 1) endLastLine(lines, ending);
  lines.splice(after + 1, 0, added);
  return join(lines);
}

/** The text of the file without one setting. Every other line stays as it is. */
export function removeSetting(text, room, key) {
  return join(walk(text).filter((one) => !isSetting(one, room, key)));
}

/** Every line with its own ending, the room it stands in, what it says and what it sets. */
function walk(text) {
  let room = '';
  return [...text.matchAll(/([^\n]*?)(\r?\n|$)/g)]
    .filter(([whole]) => whole !== '')
    .map(([, line, ending]) => {
      const found = parseLine(line);
      if (found.kind === 'room') room = found.name;
      return { text: line, ending, room, found, setting: found.kind === 'setting' ? settingOf(room, found.key) : null };
    });
}

/** Before a file could have rooms, a line said which one it was for: kitchen.volume = 7 */
function settingOf(room, key) {
  const old = room === '' && key.match(/^(\w+)\.(.+)$/);
  return old ? { room: old[1], key: old[2] } : { room, key };
}

function isSetting({ setting }, room, key) {
  return setting?.room === room && setting.key === key;
}

function withValue(line, value) {
  const [, start, rest] = line.match(/^([^=]*=\s*)(.*)$/);
  const comment = rest.search(/\s+[;#]/);
  const old = comment === -1 ? rest.trimEnd() : rest.slice(0, comment);
  const gap = /\s$/.test(start) ? '' : ' ';
  return start + (value === '' || old !== '' ? '' : gap) + value + rest.slice(old.length);
}

function endLastLine(lines, ending) {
  if (lines.length && !lines.at(-1).ending) lines.at(-1).ending = ending;
}

function join(lines) {
  return lines.map((line) => line.text + line.ending).join('');
}
