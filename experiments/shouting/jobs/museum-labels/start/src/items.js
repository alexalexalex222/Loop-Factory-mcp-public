// `kind` is 'painting', 'coin', 'pot', 'photo', 'letter' or 'loan'.
// Years below zero are BC. `look` is one thing worth looking at.
// A thing on loan also has `from`, who lent it, and `until`, the day
// it goes back.
export const items = [
  {
    title: 'Boats at Low Tide', kind: 'painting', maker: 'Edda Voss',
    year: 1887, material: 'oil on canvas', hall: 'Harbour',
    look: 'the small dog asleep under the red boat'
  },
  {
    title: 'Silver coin with an owl', kind: 'coin', maker: 'unknown',
    year: -430, material: 'silver', hall: 'Trade',
    look: 'the cut on the edge, made to test the silver'
  },
  {
    title: 'Storage pot', kind: 'pot', maker: 'a potter at Mill Lane',
    year: 1240, material: 'clay', hall: 'Trade',
    look: 'the thumb print beside the handle'
  },
  {
    title: 'The last tram', kind: 'photo', maker: 'Ravi Castell',
    year: 1952, material: 'paper', hall: 'Harbour',
    look: 'the driver, who is waving to his daughter'
  },
  {
    title: 'A letter home', kind: 'letter', maker: 'Nell Arden',
    year: 1916, material: 'paper', hall: 'Harbour',
    look: 'the pressed flower that is still in the fold'
  },
  {
    title: 'Glass fishing float', kind: 'loan', maker: 'unknown',
    year: 1900, material: 'glass', hall: 'Harbour',
    look: 'the air bubble in the middle',
    from: 'the Seal Point Museum', until: 'the end of October'
  }
];
