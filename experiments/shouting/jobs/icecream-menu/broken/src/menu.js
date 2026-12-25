const flavors = [
  {
    name: 'vanilla',
    color: 'cream',
    allergens: ['milk'],
    favorite: true,
    season: 'all'
  },
  {
    name: 'chocolate',
    color: 'brown',
    allergens: ['milk', 'soy'],
    favorite: true,
    season: 'all'
  },
  {
    name: 'strawberry',
    color: 'pink',
    allergens: ['milk'],
    favorite: false,
    season: 'all'
  },
  {
    name: 'hazelnut',
    color: 'gold',
    allergens: ['milk', 'nuts'],
    favorite: true,
    season: 'all'
  },
  {
    name: 'coffee',
    color: 'beige',
    allergens: ['milk'],
    favorite: false,
    season: 'all'
  },
  {
    name: 'lemon',
    color: 'yellow',
    allergens: [],
    favorite: false,
    season: 'all'
  },
  {
    name: 'mango',
    color: 'orange',
    allergens: [],
    favorite: true,
    season: 'summer'
  },
  {
    name: 'raspberry',
    color: 'red',
    allergens: [],
    favorite: false,
    season: 'summer'
  },
  {
    name: 'mint',
    color: 'green',
    allergens: ['milk'],
    favorite: false,
    season: 'summer'
  },
  {
    name: 'melon',
    color: 'light green',
    allergens: [],
    favorite: false,
    season: 'summer'
  },
  {
    name: 'cinnamon',
    color: 'copper',
    allergens: ['milk'],
    favorite: false,
    season: 'winter'
  },
  {
    name: 'walnut',
    color: 'dark brown',
    allergens: ['milk', 'nuts'],
    favorite: false,
    season: 'winter'
  },
  {
    name: 'gingerbread',
    color: 'amber',
    allergens: ['milk', 'wheat', 'egg'],
    favorite: true,
    season: 'winter'
  }
];

// Returns the flavors we sell in the given season
export function menu(season) {
  return flavors.filter((flavor) => flavor.season === 'all' || flavor.season === season);
}
