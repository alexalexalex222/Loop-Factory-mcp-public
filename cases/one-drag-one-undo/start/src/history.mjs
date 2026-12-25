/** The steps somebody took, and how many of them are done right now. */
export function createHistory() {
  const steps = [];
  let done = 0;
  let savedAt = 0;

  return {
    /** Take a new step. A step has a `redo` and an `undo`. */
    take(step) {
      step.redo();
      steps.length = done;
      if (savedAt > done) savedAt = -1;
      steps.push(step);
      done += 1;
    },
    undo() {
      if (done === 0) return false;
      done -= 1;
      steps[done].undo();
      return true;
    },
    redo() {
      if (done === steps.length) return false;
      steps[done].redo();
      done += 1;
      return true;
    },
    canUndo: () => done > 0,
    canRedo: () => done < steps.length,
    markSaved() { savedAt = done; },
    isSaved: () => savedAt === done
  };
}
