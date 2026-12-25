import { addressFor, firstAddressFor, freeAddress } from './address.mjs';

/** Open the site with what save() returned last time. */
export function openSite(saved = '[]') {
  const recipes = [];
  const byAddress = new Map();

  function add(title, text, wanted) {
    const address = freeAddress(wanted, (one) => byAddress.has(one));
    const recipe = { title, text, address };
    recipes.push(recipe);
    byAddress.set(address, recipe);
    return { ...recipe };
  }

  for (const { title, text, address } of JSON.parse(saved)) add(title, text, address ?? firstAddressFor(title));

  return {
    publish(title, text) {
      return add(title, text, addressFor(title));
    },

    find(address) {
      const recipe = byAddress.get(address);
      return recipe ? { ...recipe } : null;
    },

    links() {
      return recipes.map(({ title, address }) => ({ title, address }));
    },

    save() {
      return JSON.stringify(recipes, null, 2);
    }
  };
}
