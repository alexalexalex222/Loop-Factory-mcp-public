export function createBot() {
  const plugins = [];
  const problems = [];

  /**
   * Call every plugin, one after the other. Plugins may add and remove plugins meanwhile: only
   * those that were here at the start are called, and only if they are still here by then.
   */
  async function goRound(call) {
    for (const plugin of [...plugins]) {
      if (!plugins.includes(plugin)) continue;
      try {
        await call(plugin);
      } catch (error) {
        problems.push({ plugin: plugin.name, error });
      }
    }
  }

  const bot = {
    problems,

    add(plugin) {
      const place = plugins.findIndex((one) => one.name === plugin.name);
      if (place === -1) plugins.push(plugin);
      else plugins[place] = plugin;
    },

    remove(name) {
      const place = plugins.findIndex((one) => one.name === name);
      if (place !== -1) plugins.splice(place, 1);
    },

    /** Everything the plugins answer to a message, in order. */
    async message(message) {
      const answers = [];
      await goRound(async (plugin) => {
        const answer = await plugin.onMessage?.(message, bot);
        if (answer) answers.push(answer);
      });
      return answers;
    },

    /** The evening is over. */
    async goodNight() {
      await goRound((plugin) => plugin.onGoodNight?.(bot));
    }
  };
  return bot;
}
