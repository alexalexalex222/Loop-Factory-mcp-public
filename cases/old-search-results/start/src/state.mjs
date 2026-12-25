export const BROKEN = 'Search is not working right now';

/** What the page draws before anybody has typed anything. */
export const emptyState = () => ({ text: '', records: [], loading: false, error: null, hasMore: false });
