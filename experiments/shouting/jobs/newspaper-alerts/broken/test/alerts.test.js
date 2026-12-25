import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertFor } from '../src/alerts.js';
import { readers } from '../src/readers.js';
import { alertsFor } from '../src/send.js';
import { stories } from '../src/stories.js';

test('writes an alert for every kind of story', () => {
  for (const story of stories) {
    const text = alertFor(story);
    assert.ok(text.startsWith(story.section.toUpperCase()));
    assert.ok(text.length > 20);
  }
});

test('picks the right stories for a reader', () => {
  const alerts = alertsFor(stories, readers[0]);
  assert.equal(alerts.length, 3);
  assert.equal(alerts[0].id, 'a1');
});
