import { createHistory } from './history.mjs';

export function createPlanner() {
  const plants = new Map();
  const history = createHistory();
  let nextId = 1;
  let dragging = null;

  function find(id) {
    const plant = plants.get(id);
    if (!plant) throw new Error(`There is no plant ${id}`);
    return plant;
  }

  /** Change some values of a plant, as a step. */
  function change(id, values) {
    const plant = find(id);
    const keys = Object.keys(values).filter((key) => plant[key] !== values[key]);
    if (keys.length === 0) return;
    const before = Object.fromEntries(keys.map((key) => [key, plant[key]]));
    history.take({
      redo: () => Object.assign(plants.get(id), values),
      undo: () => Object.assign(plants.get(id), before)
    });
  }

  const list = () => [...plants.values()].map((plant) => ({ ...plant })).sort((a, b) => a.id - b.id);
  const picture = () => JSON.stringify(list());
  let saved = picture();

  /** While dragging the plant only follows the pointer. The step is taken when the drag is over. */
  function endDrag() {
    if (!dragging) return;
    const { id, from } = dragging;
    dragging = null;
    const plant = plants.get(id);
    if (!plant) return;
    const to = { x: plant.x, y: plant.y };
    Object.assign(plant, from);
    change(id, to);
  }

  return {
    plant(name, x, y) {
      const id = nextId++;
      history.take({
        redo: () => plants.set(id, { id, name, x, y }),
        undo: () => plants.delete(id)
      });
      return id;
    },
    pull(id) {
      const plant = { ...find(id) };
      history.take({
        redo: () => plants.delete(id),
        undo: () => plants.set(id, { ...plant })
      });
    },
    rename: (id, name) => change(id, { name }),
    moveTo: (id, x, y) => change(id, { x, y }),

    startDrag(id) {
      endDrag();
      const { x, y } = find(id);
      dragging = { id, from: { x, y } };
    },
    dragTo(x, y) {
      if (dragging) Object.assign(find(dragging.id), { x, y });
    },
    endDrag,

    undo: () => history.undo(),
    redo: () => history.redo(),
    canUndo: () => history.canUndo(),
    canRedo: () => history.canRedo(),

    save() {
      saved = picture();
      return { plants: list() };
    },
    hasUnsavedChanges: () => picture() !== saved,
    plants: list
  };
}
