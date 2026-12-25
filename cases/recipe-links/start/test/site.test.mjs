import test from 'node:test';
import assert from 'node:assert/strict';
import { openSite } from '../src/site.mjs';

test('a published recipe can be found by its address', () => {
  const site = openSite();
  assert.equal(site.publish('Leek soup', 'Wash the leeks.').address, 'leek-soup');
  assert.equal(site.find('leek-soup').text, 'Wash the leeks.');
  assert.equal(site.find('onion-soup'), null);
});

test('the second recipe with the same title gets a number', () => {
  const site = openSite();
  site.publish('Leek soup', 'one');
  assert.equal(site.publish('Leek soup!', 'two').address, 'leek-soup-2');
});

test('saved recipes are there again', () => {
  const site = openSite();
  site.publish('Leek soup', 'one');
  assert.equal(openSite(site.save()).find('leek-soup').text, 'one');
});
