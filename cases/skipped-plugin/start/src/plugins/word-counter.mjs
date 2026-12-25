/** Counts the words of the evening. */
export function wordCounter() {
  let words = 0;
  return {
    name: 'word counter',
    onMessage(message) {
      words += message.text.split(/\s+/).filter(Boolean).length;
      return message.text === '!words' ? `${words} words so far` : null;
    }
  };
}
