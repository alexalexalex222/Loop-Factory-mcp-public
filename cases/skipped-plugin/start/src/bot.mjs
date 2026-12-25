export function createBot() {
  const plugins = [];
  const problems = [];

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
      for (const plugin of plugins) {
        if (!plugin.onMessage) continue;
        try {
          const answer = await plugin.onMessage(message, bot);
          if (answer) answers.push(answer);
        } catch (error) {
          problems.push({ plugin: plugin.name, error });
        }
      }
      return answers;
    },

    /** The evening is over. */
    async goodNight() {
      for (const plugin of plugins) {
        if (!plugin.onGoodNight) continue;
        try {
          await plugin.onGoodNight(bot);
        } catch (error) {
          problems.push({ plugin: plugin.name, error });
        }
      }
    }
  };
  return bot;
}
