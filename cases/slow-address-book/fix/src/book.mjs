/** Open the address book that is on the disk. */
export async function openBook(disk) {
  const entries = JSON.parse((await disk.read()) ?? '[]');
  const byEmail = new Map();
  const plain = (email) => email?.trim().toLowerCase();
  for (const entry of entries) learn(entry);

  function learn(entry) {
    const email = plain(entry.email);
    if (email && !byEmail.has(email)) byEmail.set(email, entry);
  }

  function take(entry) {
    if (!entry.name?.trim()) throw Object.assign(new Error('This entry has no name'), { code: 'NO_NAME' });

    const known = byEmail.get(plain(entry.email));
    if (known) {
      for (const [key, value] of Object.entries(entry)) known[key] ||= value;
      return 'known';
    }
    const added = { ...entry };
    entries.push(added);
    learn(added);
    return 'new';
  }

  const save = () => disk.write(JSON.stringify(entries, null, 2));

  return {
    all: () => entries.map((entry) => ({ ...entry })),

    /** Gives `new` or `known`. By then it is on the disk: people just switch the computer off. */
    async put(entry) {
      const result = take(entry);
      await save();
      return result;
    },

    /** The same for one after the other, but on the disk only once `save` is called. */
    take,
    save
  };
}
