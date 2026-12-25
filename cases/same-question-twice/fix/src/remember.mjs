/**
 * The same function, but it remembers every answer for a while. "Nothing" (null) is an answer
 * too. Questions that come in while the first one is still open wait for that one. If asking
 * fails, everybody who waited gets the error and the next question tries again.
 *
 * `same` turns a question into the text it is remembered by.
 */
export function remember(ask, { ms, now = Date.now, same = (...question) => JSON.stringify(question) }) {
  const answers = new Map();

  return (...question) => {
    const key = same(...question);
    const known = answers.get(key);
    if (known && now() < known.until) return known.answer;

    const entry = { until: Infinity };
    entry.answer = (async () => {
      try {
        const answer = await ask(...question);
        entry.until = now() + ms;
        return answer;
      } catch (error) {
        answers.delete(key);
        throw error;
      }
    })();
    answers.set(key, entry);
    return entry.answer;
  };
}
