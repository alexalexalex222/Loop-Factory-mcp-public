/** Says hello once an evening. */
export function greeter() {
  return {
    name: 'greeter',
    onMessage(message, bot) {
      bot.remove('greeter');
      return `Hello ${message.from}, nice to see you!`;
    }
  };
}
