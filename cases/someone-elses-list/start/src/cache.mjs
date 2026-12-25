/** Remembers answers for a number of seconds. */
export function createCache({ seconds, now }) {
  const kept = new Map();
  return {
    get(key) {
      const entry = kept.get(key);
      return entry && entry.until > now() ? entry.answer : null;
    },
    set(key, answer) {
      kept.set(key, { answer, until: now() + seconds * 1000 });
    },
    /** Forget every answer whose key starts like this. */
    forget(start) {
      for (const key of kept.keys()) {
        if (key.startsWith(start)) kept.delete(key);
      }
    }
  };
}
