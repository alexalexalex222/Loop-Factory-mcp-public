/**
 * Take over the entries of a phone, one after the other. `from` is the number of the entry to
 * begin with; the first one is 1. Gives how many people were new and how many we knew.
 */
export async function importPhones(book, entries, from = 1) {
  const count = { new: 0, known: 0 };
  for (let number = from; number <= entries.length; number++) {
    try {
      count[await book.put(entries[number - 1])] += 1;
    } catch (error) {
      if (error.code === 'NO_NAME') error.number = number;
      throw error;
    }
  }
  return count;
}
