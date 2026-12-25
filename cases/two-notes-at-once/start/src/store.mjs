const FILE = 'notes.json';

/** The notes in the file. Every function looks in the file again. */
export function openStore(disk) {
  const read = async () => JSON.parse((await disk.read(FILE)) ?? '[]');
  const write = (notes) => disk.write(FILE, JSON.stringify(notes, null, 2));

  return {
    all: read,

    async add({ hive, text }) {
      const notes = await read();
      const note = { id: Math.max(0, ...notes.map((one) => one.id)) + 1, hive, text };
      await write([...notes, note]);
      return note;
    },

    /** The changed note, or null if there is no such note. */
    async change(id, text) {
      const notes = await read();
      const note = notes.find((one) => one.id === id);
      if (!note) return null;
      note.text = text;
      await write(notes);
      return note;
    },

    /** Whether there was such a note. */
    async remove(id) {
      const notes = await read();
      if (!notes.some((one) => one.id === id)) return false;
      await write(notes.filter((one) => one.id !== id));
      return true;
    }
  };
}
