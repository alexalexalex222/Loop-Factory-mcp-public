# Undo and redo

- Everything that changes the bed is a step that can be undone and redone.
- Something that changes nothing is not a step. Undo always does something you can see.
- A new step throws away the steps that could still have been redone. Nothing else does.
- Saving is not a step. The planner also saves by itself every few seconds, whatever the
  person is doing at that moment.
- `hasUnsavedChanges()` is true whenever the last save doesn't have what is on the screen.
  People lost a whole evening of work once. It must not say no when it should say yes.
