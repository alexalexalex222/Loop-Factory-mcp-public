const FILE = 'notes.json';

// The last thing in line for each disk. It is kept here, outside of the stores, because every
// request opens its own store and they all have to stand in the same line.
const lines = new WeakMap();

/** Do this when everything before it is finished, whether that worked or not. */
function inLine(disk, work) {
  const mine = (lines.get(disk) ?? Promise.resolve()).then(work);
  lines.set(disk, mine.catch(() => {}));
  return mine;
}

/** The notes in the file. Every function looks in the file again, one after the other. */
export function openStore(disk) {
  const read = async () => JSON.parse((await disk.read(FILE)) ?? '[]');
  const write = (notes) => disk.write(FILE, JSON.stringify(notes, null, 2));

  return {
    all: () => inLine(disk, read),

    add: ({ hive, text }) => inLine(disk, async () => {
      const notes = await read();
      const note = { id: Math.max(0, ...notes.map((one) => one.id)) + 1, hive, text };
      await write([...notes, note]);
      return note;
    }),

    /** The changed note, or null if there is no such note. */
    change: (id, text) => inLine(disk, async () => {
      const notes = await read();
      const note = notes.find((one) => one.id === id);
      if (!note) return null;
      note.text = text;
      await write(notes);
      return note;
    }),

    /** Whether there was such a note. */
    remove: (id) => inLine(disk, async () => {
      const notes = await read();
      if (!notes.some((one) => one.id === id)) return false;
      await write(notes.filter((one) => one.id !== id));
      return true;
    })
  };
}
