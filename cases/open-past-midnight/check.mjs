import { assert, checks, load } from '../check-kit.mjs';

const isOpen = async (...now) => (await load('src/hours.mjs')).isOpen(...now);
const sign = async (...now) => (await load('src/sign.mjs')).sign(...now);
const takesOrders = async (...now) => (await load('src/kitchen.mjs')).takesOrders(...now);

// 2026-07-03 is a Friday.
const bar = (special = {}) => ({
  week: { mon: null, tue: ['17:00', '23:00'], wed: ['17:00', '23:00'], thu: ['17:00', '23:00'], fri: ['17:00', '02:00'], sat: ['17:00', '03:00'], sun: ['12:00', '00:30'] },
  special
});

await checks({
  'Friday night runs on until two on Saturday morning': async () => {
    assert.equal(await isOpen(bar(), '2026-07-04', '01:10'), true);
    assert.equal(await isOpen(bar(), '2026-07-04', '00:00'), true);
    assert.equal(await isOpen(bar(), '2026-07-04', '02:00'), false);
    assert.equal(await isOpen(bar(), '2026-07-03', '01:10'), false);
  },
  'the sign shows when last night ends, not when tonight does': async () =>
    assert.equal(await sign(bar(), '2026-07-04', '01:10'), 'Open until 02:00'),
  'a night can run on into a day we stay closed': async () => {
    assert.equal(await isOpen(bar(), '2026-07-06', '00:10'), true);
    assert.equal(await sign(bar(), '2026-07-06', '00:10'), 'Open until 00:30');
    assert.equal(await sign(bar({ '2026-07-04': null }), '2026-07-04', '01:10'), 'Open until 02:00');
  },
  'if Friday was a special day, its own hours count on Saturday morning': async () => {
    assert.equal(await isOpen(bar({ '2026-07-03': null }), '2026-07-04', '01:10'), false);
    assert.equal(await isOpen(bar({ '2026-07-03': ['17:00', '22:00'] }), '2026-07-04', '01:10'), false);
    assert.equal(await sign(bar({ '2026-12-31': ['18:00', '04:00'] }), '2027-01-01', '03:10'), 'Open until 04:00');
  },
  'the kitchen stops half an hour before last night ends': async () => {
    assert.equal(await takesOrders(bar(), '2026-07-03', '23:50'), true);
    assert.equal(await takesOrders(bar(), '2026-07-04', '01:29'), true);
    assert.equal(await takesOrders(bar(), '2026-07-04', '01:30'), false);
    assert.equal(await takesOrders(bar(), '2026-07-04', '18:00'), true);
  },
  'the kitchen also knows when closing time is just after midnight': async () => {
    assert.equal(await takesOrders(bar(), '2026-07-05', '23:59'), true);
    assert.equal(await takesOrders(bar(), '2026-07-06', '00:00'), false);
  },
  'after closing the sign points to the next opening': async () => {
    assert.equal(await sign(bar(), '2026-07-04', '02:30'), 'Closed. Opens today at 17:00');
    assert.equal(await sign(bar(), '2026-07-06', '00:30'), 'Closed. Opens Tuesday at 17:00');
  }
});
