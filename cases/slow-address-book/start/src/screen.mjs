import { importPhones } from './import.mjs';

/** What the screen says after somebody pressed Import. */
export async function pressImport(book, entries, from) {
  try {
    const count = await importPhones(book, entries, from);
    return `Done. ${count.new} new people, and ${count.known} we knew already.`;
  } catch (error) {
    if (!error.number) throw error;
    return `Entry ${error.number} has no name. Everybody before it is in the book now. Correct it `
      + `on the phone, today or another day, and go on from number ${error.number}.`;
  }
}
