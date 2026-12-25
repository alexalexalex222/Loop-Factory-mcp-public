/**
 * Types, and then tells people who can't see the list what came up.
 * `say` reads a text out loud. We say one thing for each list that is shown, or it never stops talking.
 */
export async function typeAndSay(search, text, say) {
  const shown = await search.type(text);
  if (!shown) return;
  const { records, error } = search.state();
  say(error ?? (records.length === 1 ? '1 record' : `${records.length} records`));
}
