import { noticeFor } from './notices.js';

export function board(trips) {
  return trips
    .toSorted((a, b) => a.leaves.localeCompare(b.leaves))
    .map(noticeFor);
}
