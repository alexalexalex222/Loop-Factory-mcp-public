// `kind` is one of: 'first', 'check-up', 'blood-test', 'jab', 'phone',
// 'moved' or 'cancelled'. A moved visit also has `was`, the day it had before.
export const visits = [
  { name: 'Ana Reyes', phone: '555 0111', kind: 'first', who: 'Dr Okafor', day: '2026-03-10', time: '09:30' },
  { name: 'Bert Molina', phone: '555 0112', kind: 'check-up', who: 'Dr Okafor', day: '2026-03-04', time: '14:00' },
  { name: 'Cleo Hart', phone: '555 0113', kind: 'blood-test', who: 'Nurse Lund', day: '2026-03-10', time: '08:15' },
  { name: 'Dan Whitby', phone: '555 0114', kind: 'jab', who: 'Nurse Lund', day: '2026-03-03', time: '11:45' },
  { name: 'Edie Marsh', phone: '555 0115', kind: 'phone', who: 'Dr Silva', day: '2026-03-04', time: '16:20' },
  { name: 'Finn Oduya', phone: '555 0116', kind: 'moved', who: 'Dr Silva', day: '2026-03-10', was: '2026-03-05', time: '10:00' },
  { name: 'Gita Nair', phone: '555 0117', kind: 'cancelled', who: 'Dr Okafor', day: '2026-03-04', time: '12:30' }
];
