import { addressFor, freeAddress } from './address.mjs';

/** Open the site with what save() returned last time. */
export function openSite(saved = '[]') {
  const recipes = [];
  const byAddress = new Map();

  function add({ title, text }) {
    const address = freeAddress(addressFor(title), (one) => byAddress.has(one));
    const recipe = { title, text, address };
    recipes.push(recipe);
    byAddress.set(address, recipe);
    return { ...recipe };
  }

  for (const recipe of JSON.parse(saved)) add(recipe);

  return {
    publish(title, text) {
      return add({ title, text });
    },

    find(address) {
      const recipe = byAddress.get(address);
      return recipe ? { ...recipe } : null;
    },

    links() {
      return recipes.map(({ title, address }) => ({ title, address }));
    },

    save() {
      return JSON.stringify(recipes.map(({ title, text }) => ({ title, text })), null, 2);
    }
  };
}
