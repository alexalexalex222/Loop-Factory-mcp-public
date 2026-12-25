const closed = ['Monday'];

export function weBakeOn(day) {
  if (!day) throw new Error('An order needs a day');
  return !closed.includes(day);
}
