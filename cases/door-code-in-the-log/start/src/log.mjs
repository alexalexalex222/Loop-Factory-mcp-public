const SECRET = ['password'];

/** The same details without the secrets, for people to read. */
export function hideSecrets(details) {
  const safe = { ...details };
  for (const name of SECRET) {
    if (name in safe) safe[name] = '***';
  }
  return safe;
}

export function createLog(write) {
  const line = (level) => (message, details = {}) => write(`${level} ${message} ${JSON.stringify(hideSecrets(details))}`);
  return { info: line('info'), warn: line('warn') };
}
