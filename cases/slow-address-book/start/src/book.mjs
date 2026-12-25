/** Open the address book that is on the disk. */
export async function openBook(disk) {
  const entries = JSON.parse((await disk.read()) ?? '[]');

  function find(email) {
    const wanted = email?.trim().toLowerCase();
    return wanted && entries.find((one) => one.email?.trim().toLowerCase() === wanted);
  }

  return {
    all: () => entries.map((entry) => ({ ...entry })),

    /** Gives `new` or `known`. By then it is on the disk: people just switch the computer off. */
    async put(entry) {
      if (!entry.name?.trim()) throw Object.assign(new Error('This entry has no name'), { code: 'NO_NAME' });

      const known = find(entry.email);
      if (known) {
        for (const [key, value] of Object.entries(entry)) known[key] ||= value;
      } else {
        entries.push({ ...entry });
      }
      await disk.write(JSON.stringify(entries, null, 2));
      return known ? 'known' : 'new';
    }
  };
}
