/** What one line of a settings file says. */
export function parseLine(line) {
  const text = line.trim();
  if (text === '') return { kind: 'empty' };
  if (text.startsWith(';') || text.startsWith('#')) return { kind: 'comment' };

  const room = text.match(/^\[([^\]]*)\]/);
  if (room) return { kind: 'room', name: room[1].trim() };

  const equals = text.indexOf('=');
  if (equals < 1) return { kind: 'unknown' };
  const key = text.slice(0, equals).trim();
  const value = text.slice(equals + 1).replace(/\s[;#].*$/, '').trim();
  return { kind: 'setting', key, value };
}
