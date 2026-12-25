/**
 * The members, from what the sign-up form saved. `form` says which form somebody used. The new
 * one, 2, saves what people type. The old one saved it the way its own web page needed it.
 */
export function readMembers(text) {
  return JSON.parse(text).map(({ name, nickname, lane, form }) => {
    const typed = form === 2 ? (value) => value : asTyped;
    return { name: typed(name), nickname: typed(nickname), lane, form };
  });
}

const SIGNS = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };

/** Turn what the old form saved back into what somebody typed. */
function asTyped(value) {
  return value?.replace(/&(?:amp|lt|gt|quot|#39);/g, (sign) => SIGNS[sign]);
}
