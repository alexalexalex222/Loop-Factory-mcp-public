const rules = {
  'oil on canvas': {
    box: 'flat crate',
    text: [
      'Carry it upright with two people and hold only the frame.',
      'Keep it out of the sun, and light it from above.',
      'Store it upright, with a sheet of card on each side.'
    ]
  },
  silver: {
    box: 'small padded box',
    text: [
      'Wear cotton gloves, because skin leaves marks on silver.',
      'Any light is fine.',
      'Store it in a dry drawer, away from rubber and wool.'
    ]
  },
  clay: {
    box: 'deep padded box',
    text: [
      'Hold it from below with both hands, never by the handle.',
      'Any light is fine.',
      'Store it on a low shelf, on a ring of soft foam.'
    ]
  },
  paper: {
    box: 'flat folder',
    text: [
      'Carry it flat on a board, with clean and dry hands.',
      'Keep the light low, and never show it for over 3 months.',
      'Store it flat in a folder without acid.'
    ]
  },
  glass: {
    box: 'deep padded box',
    text: [
      'Carry it alone in a padded tray, one person at a time.',
      'Keep hot lamps away from it.',
      'Store it on a low shelf where nothing can knock it.'
    ]
  }
};

const unknown = {
  box: 'ask first',
  text: ['Please ask the head of the store before you touch it.']
};

const rulesFor = (item) => rules[item.material] ?? unknown;

export function careFor(item) {
  return `${item.title}: ${rulesFor(item).text.join(' ')}`;
}

export function boxesFor(items) {
  return Object.groupBy(items, (item) => rulesFor(item).box);
}
