/** Customers who want to hear when something is back on the shelf. */
export function createWaiting() {
  let list = [];

  return {
    add(item, tell) {
      list.push({ item, tell });
    },

    /** Tell everybody whose item is there now, and forget them. */
    look(onShelf) {
      const lucky = list.filter(({ item }) => onShelf(item) > 0);
      list = list.filter((one) => !lucky.includes(one));
      for (const { item, tell } of lucky) tell(item);
    }
  };
}
