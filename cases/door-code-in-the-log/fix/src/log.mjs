// `code` is a door code, `typed` is what somebody tried at a door.
const SECRET = new Set(['password', 'code', 'typed']);

/** The same details without the secrets, however deep they are. The original is not touched. */
export function hideSecrets(details) {
  if (Array.isArray(details)) return details.map(hideSecrets);
  if (details === null || typeof details !== 'object') return details;
  return Object.fromEntries(Object.entries(details).map(([name, value]) =>
    [name, SECRET.has(name) ? '***' : hideSecrets(value)]));
}

export function createLog(write) {
  const line = (level) => (message, details = {}) => write(`${level} ${message} ${JSON.stringify(hideSecrets(details))}`);
  return { info: line('info'), warn: line('warn') };
}
