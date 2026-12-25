import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlanner } from '../src/planner.mjs';

test('planting, renaming and pulling can be undone and redone', () => {
  const bed = createPlanner();
  const id = bed.plant('Tomato', 10, 20);
  bed.rename(id, 'Cherry tomato');
  bed.pull(id);
  assert.deepEqual(bed.plants(), []);
  bed.undo();
  bed.undo();
  assert.deepEqual(bed.plants(), [{ id, name: 'Tomato', x: 10, y: 20 }]);
  bed.redo();
  assert.equal(bed.plants()[0].name, 'Cherry tomato');
});

test('a plant follows the pointer', () => {
  const bed = createPlanner();
  const id = bed.plant('Bean', 0, 0);
  bed.startDrag(id);
  bed.dragTo(5, 5);
  bed.dragTo(30, 10);
  assert.deepEqual(bed.plants(), [{ id, name: 'Bean', x: 30, y: 10 }]);
  bed.endDrag();
  assert.deepEqual(bed.plants(), [{ id, name: 'Bean', x: 30, y: 10 }]);
});

test('saving clears the warning until the next change', () => {
  const bed = createPlanner();
  bed.plant('Leek', 1, 1);
  assert.equal(bed.hasUnsavedChanges(), true);
  bed.save();
  assert.equal(bed.hasUnsavedChanges(), false);
  bed.undo();
  assert.equal(bed.hasUnsavedChanges(), true);
});
