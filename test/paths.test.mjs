// A file that is only reached by its path is easy to delete by accident. No import breaks, and
// nobody notices until the day it is needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { filesIn } from '../src/try/jobs.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = (folder) => filesIn(join(root, folder)).map((file) => join(folder, file));

test('every file the code reaches by its path is there', () => {
  const missing = [];
  for (const file of [...files('src'), ...files('scripts')].filter((name) => /\.mjs$/.test(name))) {
    for (const [, path] of readFileSync(join(root, file), 'utf8').matchAll(/new URL\(\s*['"`]([^'"`$]+)['"`]\s*,\s*import\.meta\.url/g)) {
      if (!existsSync(join(root, dirname(file), path))) missing.push(`${file} wants ${path}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('src/README.md names every file in src, and no other', () => {
  const text = readFileSync(join(root, 'src/README.md'), 'utf8');
  const named = new Set([...text.matchAll(/`([\w./-]+(?:\.mjs|\/))`/g)].map(([, name]) => name));
  const real = files('src').map((file) => file.slice(4)).filter((file) => file !== 'README.md');
  assert.deepEqual(real.filter((file) => !named.has(file) && ![...named].some((name) => name.endsWith('/') && name !== 'try/' && file.startsWith(name))), []);
  assert.deepEqual([...named].filter((name) => !existsSync(join(root, 'src', name))), []);
});
