import { BROKEN, emptyState } from './state.mjs';

export function createSearch(ask) {
  let now = emptyState();
  let page = 1;
  let latest = 0;

  /**
   * Ask for one page. The answer only counts if nobody has typed anything since.
   * Returns whether it did.
   */
  async function load(wanted, records) {
    const mine = ++latest;
    now = { ...now, loading: true, error: null };
    let change;
    try {
      const answer = await ask(now.text.trim(), wanted);
      change = { records: [...records, ...answer.records], hasMore: answer.hasMore };
    } catch {
      change = { error: BROKEN };
    }
    if (mine !== latest) return false;
    if (!change.error) page = wanted;
    now = { ...now, ...change, loading: false };
    return true;
  }

  return {
    state: () => ({ ...now, records: [...now.records] }),

    /** Returns false when somebody typed something else before the answer was there. */
    async type(text) {
      if (text.trim() === '') {
        latest += 1;
        now = { ...emptyState(), text };
        return true;
      }
      now = { ...now, text };
      return load(1, []);
    },

    async more() {
      if (now.loading || !now.hasMore) return;
      await load(page + 1, now.records);
    }
  };
}
