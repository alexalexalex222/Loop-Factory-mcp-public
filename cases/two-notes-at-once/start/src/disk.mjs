import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** The files in a folder on the drive in the club house. */
export function realDisk(folder) {
  return {
    /** The text of a file, or null if there is no such file. */
    async read(name) {
      try {
        return await readFile(join(folder, name), 'utf8');
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    },
    async write(name, text) {
      await writeFile(join(folder, name), text);
    }
  };
}
