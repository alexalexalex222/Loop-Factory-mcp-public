/** The same function, but it remembers every answer for a while. */
export function remember(ask, { ms, now = Date.now }) {
  const answers = new Map();

  return async (...question) => {
    const key = question.join(' ');
    const known = answers.get(key);
    if (known?.answer && now() < known.until) return known.answer;

    const answer = await ask(...question);
    answers.set(key, { answer, until: now() + ms });
    return answer;
  };
}
