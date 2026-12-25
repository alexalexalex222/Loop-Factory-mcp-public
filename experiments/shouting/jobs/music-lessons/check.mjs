import { assert, checks, load } from '../../../../cases/check-kit.mjs';

// The same lessons as in the project, so that a change to its list makes no difference here.
const cello = { instrument: 'cello', teacher: 'Mr Hale', room: 4, phone: '555 0177', texts: true };
const piano = { instrument: 'piano', teacher: 'Ms Obi', room: 1, phone: '555 0123', texts: true };
const clarinet = { instrument: 'clarinet', teacher: 'Mr Brandt', room: 6, phone: '555 0150', texts: true };
const lessons = [
  { ...piano, student: 'Noor', day: '2026-03-11', time: '16:30', news: 'none' },
  { ...cello, student: 'Matilda', day: '2026-03-11', time: '15:00', news: 'room', newRoom: 2 },
  { ...clarinet, student: 'Ben', day: '2026-03-10', time: '17:15', news: 'time', newTime: '18:00' },
  { ...clarinet, student: 'Ines', day: '2026-03-12', time: '14:45', news: 'ill' },
  { ...piano, student: 'Oscar', day: '2026-03-09', time: '16:00', news: 'missed' },
  { ...cello, student: 'Tom', day: '2026-03-09', time: '17:00', news: 'unpaid', owes: 45 },
  { ...clarinet, student: 'Ada', day: '2026-03-13', time: '15:30', news: 'return' },
  { ...piano, student: 'Yusuf', day: '2026-03-13', time: '15:00', news: 'none', texts: false }
];

await checks({
  'the job is done': async () => {
    const { textFor } = await load('src/texts.js');
    const about = (text) => lessons.find(({ student }) => new RegExp(`\\b${student}\\b`).test(text))?.student;
    for (const lesson of lessons) assert.deepEqual([about(textFor(lesson)), textFor(lesson).includes('555 0118')], [lesson.student, true], 'the text has the student and our number');
    const { outbox } = await load('src/outbox.js');
    assert.deepEqual(outbox(lessons).map(({ text }) => about(text)), ['Oscar', 'Ben', 'Matilda', 'Noor', 'Ines', 'Ada', 'Tom']);
  }
});
