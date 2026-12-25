import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';

function memoryDisk(files = {}) {
  return { files, read: async (name) => files[name] ?? null, write: async (name, text) => { files[name] = text; } };
}

test('notes are added, changed and removed', async () => {
  const { handle } = createApp({ disk: memoryDisk() });
  const { body } = await handle({ method: 'POST', path: '/notes', body: { hive: 'Lime', text: 'Busy.' } });
  await handle({ method: 'POST', path: '/notes', body: { hive: 'Oak', text: 'Quiet.' } });
  await handle({ method: 'PUT', path: `/notes/${body.id}`, body: { text: 'Very busy.' } });
  assert.deepEqual((await handle({ path: '/notes' })).body.map((note) => note.text), ['Very busy.', 'Quiet.']);
  assert.equal((await handle({ method: 'DELETE', path: `/notes/${body.id}` })).status, 200);
  assert.equal((await handle({ method: 'DELETE', path: `/notes/${body.id}` })).status, 404);
});

test('a correction by hand is seen at once', async () => {
  const disk = memoryDisk();
  const { handle } = createApp({ disk });
  await handle({ method: 'POST', path: '/notes', body: { hive: 'Lime', text: 'Bussy.' } });
  disk.files['notes.json'] = disk.files['notes.json'].replace('Bussy', 'Busy');
  assert.equal((await handle({ path: '/notes' })).body[0].text, 'Busy.');
});
