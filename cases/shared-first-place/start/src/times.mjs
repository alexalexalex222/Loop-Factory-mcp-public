/** '41:20' or '1:02:10' in seconds. */
export function seconds(time) {
  return time.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
}
