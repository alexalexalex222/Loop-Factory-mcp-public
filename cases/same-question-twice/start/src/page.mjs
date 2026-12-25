/** What one listener sees while a song is on. `hearts` are the titles this listener likes. */
export async function pageFor(songs, { title, artist }, hearts = []) {
  const page = (await songs.info(title, artist)) ?? {};
  page.title = title.trim();
  page.artist = artist.trim();
  page.heart = hearts.includes(page.title);
  return page;
}
