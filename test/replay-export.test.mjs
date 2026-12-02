import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const replay = join(root, 'docs', 'replay');

test('committed replay data and HTML match a fresh export', (t) => {
  const scratch = mkdtempSync(join(tmpdir(), 'loop-factory-replay-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));

  for (const file of ['export-replay.mjs', 'render.mjs']) {
    cpSync(join(replay, file), join(scratch, file));
  }
  execFileSync(process.execPath, [join(scratch, 'export-replay.mjs'), root]);

  for (const file of ['replay-data.js', 'index.html']) {
    assert.ok(
      readFileSync(join(scratch, file)).equals(readFileSync(join(replay, file))),
      `${file} differs from the replay export. Run npm run replay:export.`
    );
  }
  assert.match(readFileSync(join(replay, 'index.html'), 'utf8'), /href="\.\.\/release-2026-12\/RESTART-INVARIANT\.md"/);
  assert.ok(readFileSync(join(replay, '..', 'release-2026-12', 'RESTART-INVARIANT.md')).length);
});
