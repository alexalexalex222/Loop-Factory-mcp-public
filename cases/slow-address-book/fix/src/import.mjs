/**
 * Take over the entries of a phone, one after the other. `from` is the number of the entry to
 * begin with; the first one is 1. Gives how many people were new and how many we knew.
 *
 * The book is saved once, at the end or where the import stops: whoever came before an entry
 * without a name is in the book, and the import can go on from there later.
 */
export async function importPhones(book, entries, from = 1) {
  const count = { new: 0, known: 0 };
  try {
    for (let number = from; number <= entries.length; number++) {
      try {
        count[book.take(entries[number - 1])] += 1;
      } catch (error) {
        if (error.code === 'NO_NAME') error.number = number;
        throw error;
      }
    }
  } finally {
    await book.save();
  }
  return count;
}
