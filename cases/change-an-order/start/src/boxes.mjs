/** What is really needed for some lines, with every gift box unpacked. Returns a Map of item to count. */
export function unpack(lines, boxes, needed = new Map(), times = 1) {
  for (const { item, count } of lines) {
    if (boxes[item]) unpack(boxes[item], boxes, needed, times * count);
    else needed.set(item, (needed.get(item) ?? 0) + times * count);
  }
  return needed;
}
