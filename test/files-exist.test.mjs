// Some files are only loaded on one system or on one path through the code. A cleanup once
// removed the program that starts agents on Windows, and nothing on a Mac noticed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('every file the program names is there', () => {
  const missing = [];
  let looked = 0;
  for (const top of ['src', 'scripts']) {
    for (const file of readdirSync(join(ROOT, top), { recursive: true }).filter((name) => name.endsWith('.mjs'))) {
      const path = join(ROOT, top, file);
      for (const [, named] of readFileSync(path, 'utf8').matchAll(/(?:from\s+|import\(\s*|import\s+|new URL\(\s*)['"](\.{1,2}\/[^'"]+\.\w+)['"]/g)) {
        looked += 1;
        if (!existsSync(join(dirname(path), named))) missing.push(`${top}/${file} names ${named}`);
      }
    }
  }
  assert.ok(looked > 50, `only found ${looked} names`);
  assert.deepEqual(missing, []);
});
