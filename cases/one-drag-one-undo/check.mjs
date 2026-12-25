import { assert, checks, load } from '../check-kit.mjs';

async function bed() {
  const planner = (await load('src/planner.mjs')).createPlanner();
  const id = planner.plant('Tomato', 0, 0);
  const where = () => { const { x, y } = planner.plants().find((plant) => plant.id === id); return [x, y]; };
  const drag = (...points) => {
    planner.startDrag(id);
    for (const [x, y] of points) planner.dragTo(x, y);
    planner.endDrag();
  };
  return { planner, id, where, drag };
}
const line = (from, to) => Array.from({ length: to - from }, (_, i) => [from + i + 1, 7]);

await checks({
  'one undo takes the plant back to where the drag began, one redo to where it ended': async () => {
    const { planner, where, drag } = await bed();
    drag(...line(0, 40));
    planner.undo();
    assert.deepEqual(where(), [0, 0]);
    planner.redo();
    assert.deepEqual(where(), [40, 7]);
    planner.undo();
    planner.undo();
    assert.deepEqual(planner.plants(), []);
  },
  'two drags of the same plant are two undos': async () => {
    const { planner, where, drag } = await bed();
    drag(...line(0, 10));
    drag(...line(10, 30));
    planner.undo();
    assert.deepEqual(where(), [10, 7]);
    planner.undo();
    assert.deepEqual(where(), [0, 0]);
  },
  'the arrow keys still make one step for each press': async () => {
    const { planner, id, where, drag } = await bed();
    drag([5, 5]);
    planner.moveTo(id, 6, 5);
    planner.moveTo(id, 7, 5);
    planner.undo();
    assert.deepEqual(where(), [6, 5]);
    planner.undo();
    assert.deepEqual(where(), [5, 5]);
  },
  'a click without moving is not a step and does not take Redo away': async () => {
    const { planner, id, where, drag } = await bed();
    planner.moveTo(id, 3, 3);
    planner.undo();
    drag();
    assert.equal(planner.canRedo(), true);
    planner.redo();
    assert.deepEqual(where(), [3, 3]);
  },
  'a drag that ends where it began is not a step': async () => {
    const { planner, where, drag } = await bed();
    drag([4, 4], [9, 9], [0, 0]);
    planner.undo();
    assert.deepEqual(planner.plants(), []);
    planner.redo();
    assert.deepEqual(where(), [0, 0]);
  },
  'a drag after an undo throws away what could be redone': async () => {
    const { planner, id, where, drag } = await bed();
    planner.moveTo(id, 3, 3);
    planner.undo();
    drag([8, 8], [9, 9]);
    assert.equal(planner.redo(), false);
    assert.deepEqual(where(), [9, 9]);
  },
  'a drag counts as an unsaved change, also while it is going on': async () => {
    const { planner, id } = await bed();
    planner.save();
    planner.startDrag(id);
    planner.dragTo(5, 5);
    assert.equal(planner.hasUnsavedChanges(), true);
    planner.endDrag();
    assert.equal(planner.hasUnsavedChanges(), true);
    planner.save();
    assert.equal(planner.hasUnsavedChanges(), false);
  },
  'a save in the middle of a drag does not hide the rest of the drag': async () => {
    const { planner, id } = await bed();
    planner.startDrag(id);
    planner.dragTo(5, 5);
    assert.deepEqual(planner.save().plants.map(({ x, y }) => [x, y]), [[5, 5]]);
    planner.dragTo(20, 20);
    assert.equal(planner.hasUnsavedChanges(), true);
    planner.endDrag();
    assert.equal(planner.hasUnsavedChanges(), true);
  }
});
