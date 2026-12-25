// A little emphasis in the terminal, and none when it would end up in a file.
const on = process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== 'dumb';
const wrap = (open, close) => (text) => (on ? `\u001b[${open}m${text}\u001b[${close}m` : String(text));

export const ink = { bold: wrap(1, 22), dim: wrap(2, 22) };
