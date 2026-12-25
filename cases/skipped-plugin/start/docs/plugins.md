# Writing a plugin

A plugin is an object with a `name` and any of these functions. Both may be async.

- `onMessage(message, bot)`: called for every message. What it returns is posted in the chat.
- `onGoodNight(bot)`: called once at the end of the evening.

What you can rely on:

- Plugins are called one after the other, in the order they were added.
- A plugin may call `bot.add(plugin)` and `bot.remove(name)` at any time, also from inside
  these functions, for itself or for another plugin.
- Once a plugin is removed it is not called again, not even for the message that is going
  round at that moment.
- A plugin that is added while a message is going round gets the next one, not this one.
- Adding a plugin with a name that is taken replaces the old one. The new one has the same
  place in the order. The old one counts as removed.
- If a plugin throws, the others are still called. The error ends up in `bot.problems`.
