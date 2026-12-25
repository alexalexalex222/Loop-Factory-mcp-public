// `weight` says how important a story is, from 1 to 10. Every story has a
// `section` and a `town`. What else it has depends on its `kind`.
export const stories = [
  { id: 'a1', kind: 'election', section: 'politics', town: 'Harbour Town', weight: 9, winner: 'Edda Marlowe', job: 'mayor', percent: 54 },
  { id: 'a2', kind: 'match', section: 'sport', town: 'Mill Lane', weight: 6, home: 'Mill Lane Rovers', away: 'Harbour United', score: '3-2', hero: 'Tomas Quill' },
  { id: 'a3', kind: 'road', section: 'traffic', town: 'Seal Point', weight: 5, road: 'the Quarry Bridge', until: 'Friday 24 April', why: 'loose stones' },
  { id: 'a4', kind: 'storm', section: 'weather', town: 'Seal Point', weight: 8, from: '18:00', gust: 104, advice: 'stay away from the pier' },
  { id: 'a5', kind: 'farewell', section: 'people', town: 'Harbour Town', weight: 4, name: 'Nell Arden', age: 101, knownFor: 'painting every boat in the harbour' },
  { id: 'a6', kind: 'court', section: 'courts', town: 'Harbour Town', weight: 7, who: 'the ferry company', outcome: 'has to pay back 40,000 tickets' },
  { id: 'a7', kind: 'school', section: 'schools', town: 'Mill Lane', weight: 3, school: 'Mill Lane School', news: 'gets 6 new classrooms', when: 'in September' },
  { id: 'a8', kind: 'correction', section: 'corrections', town: 'Mill Lane', weight: 2, wrong: 'the market is on Sunday', right: 'it is on Saturday' }
];
