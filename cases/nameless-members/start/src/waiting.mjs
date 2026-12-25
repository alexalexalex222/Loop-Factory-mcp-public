/** Read the waiting list: who is waiting, and for how many plots. */
export function importWaiting(text) {
  const lines = text.split('\n').filter((line) => line !== '');
  const columns = lines.shift().split(',');
  const name = columns.indexOf('name');
  const plots = columns.indexOf('plots');
  return lines.map((line) => {
    const cells = line.split(',');
    return { name: cells[name], plots: Number(cells[plots]) };
  });
}
