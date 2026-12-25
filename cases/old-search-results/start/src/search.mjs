import { BROKEN, emptyState } from './state.mjs';

export function createSearch(ask) {
  let now = emptyState();
  let page = 1;

  return {
    state: () => ({ ...now, records: [...now.records] }),

    async type(text) {
      if (text.trim() === '') {
        now = { ...emptyState(), text };
        return;
      }
      now = { ...now, text, loading: true, error: null };
      try {
        const answer = await ask(text.trim(), 1);
        page = 1;
        now = { ...now, records: answer.records, hasMore: answer.hasMore };
      } catch {
        now = { ...now, error: BROKEN };
      } finally {
        now = { ...now, loading: false };
      }
    },

    async more() {
      if (now.loading || !now.hasMore) return;
      now = { ...now, loading: true, error: null };
      try {
        const answer = await ask(now.text.trim(), page + 1);
        page += 1;
        now = { ...now, records: [...now.records, ...answer.records], hasMore: answer.hasMore };
      } catch {
        now = { ...now, error: BROKEN };
      } finally {
        now = { ...now, loading: false };
      }
    }
  };
}
