// since: the day the phone came in
// state: 'waiting', 'working', 'ready' or 'collected'
export const tickets = [
  { code: 'T31', fault: 'screen', since: '2026-03-02', urgent: false, inStock: true, state: 'waiting' },
  { code: 'T32', fault: 'water', since: '2026-03-02', urgent: true, inStock: true, state: 'waiting' },
  { code: 'T33', fault: 'camera', since: '2026-02-27', urgent: false, inStock: false, state: 'waiting' },
  { code: 'T34', fault: 'battery', since: '2026-03-03', urgent: false, inStock: true, state: 'working' },
  { code: 'T35', fault: 'makes a noise', since: '2026-03-03', urgent: true, inStock: false, state: 'waiting' },
  { code: 'T36', fault: 'screen', since: '2026-02-25', urgent: false, inStock: true, state: 'ready' }
];
