// The page that says what every file in src is for has to stay true.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { filesIn } from '../src/try/jobs.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = (folder) => filesIn(join(root, folder)).map((file) => join(folder, file));

test('src/README.md names every file in src, and no other', () => {
  const text = readFileSync(join(root, 'src/README.md'), 'utf8');
  const named = new Set([...text.matchAll(/`([\w./-]+(?:\.mjs|\/))`/g)].map(([, name]) => name));
  const real = files('src').map((file) => file.slice(4).replaceAll('\\', '/')).filter((file) => file !== 'README.md');
  assert.deepEqual(real.filter((file) => !named.has(file) && ![...named].some((name) => name.endsWith('/') && name !== 'try/' && file.startsWith(name))), []);
  assert.deepEqual([...named].filter((name) => !existsSync(join(root, 'src', name))), []);
});
