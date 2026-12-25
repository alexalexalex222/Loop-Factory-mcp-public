# Garden planner

Draws a vegetable bed and lets you put plants in it. `createPlanner()` is everything behind the screen.

Changing the bed:

- `plant(name, x, y)` returns the id of the new plant.
- `moveTo(id, x, y)` is for the arrow keys. Each press is a step of its own.
- `startDrag(id)`, `dragTo(x, y)` and `endDrag()` follow the pointer. The screen calls `dragTo`
  many times a second, and calls the other two for every click on a plant as well.
- `rename(id, name)` and `pull(id)`.

Going back: `undo()`, `redo()`, `canUndo()`, `canRedo()`. See [docs/history.md](docs/history.md).

Saving: `save()` returns the bed to be stored. `hasUnsavedChanges()` decides whether we ask
"Leave without saving?" when the window is closed.

`plants()` is what the screen draws. Run the tests with `npm test`.
