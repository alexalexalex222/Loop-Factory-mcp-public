import test from 'node:test';
import assert from 'node:assert/strict';
import { makeLetter } from '../src/letter.mjs';

const news = { text: 'The pool is warm again.', html: '<h2>News</h2><p>The pool is <b>warm</b> again.</p>' };

test('the letter has the name, the lane and the news', () => {
  const letter = makeLetter({ name: 'Ines Moor', nickname: 'Otter', lane: 4 }, news);
  assert.equal(letter.subject, 'Ines Moor, your swimming news');
  assert.equal(letter.text, 'Hello Ines Moor, you swim in lane 4.\n\nThe pool is warm again.\n\nSee you in the water, Otter!\n');
  assert.match(letter.html, /<p class="hello">Hello Ines Moor, you swim in lane 4\.<\/p>/);
  assert.match(letter.html, /<div class="news"><h2>News<\/h2>/);
});

test('someone without a nickname gets an empty blank', () => {
  assert.match(makeLetter({ name: 'Ines', lane: 1 }, news).text, /See you in the water, !/);
});
