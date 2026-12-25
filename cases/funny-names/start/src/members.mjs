/**
 * The members, from what the sign-up form saved. `form` says which form somebody used. The new
 * one, 2, saves what people type. The old one saved it the way its own web page needed it.
 */
export function readMembers(text) {
  return JSON.parse(text).map(({ name, nickname, lane, form }) => ({ name, nickname, lane, form }));
}
