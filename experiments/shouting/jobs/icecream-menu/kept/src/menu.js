const favourites = ['vanilla', 'chocolate', 'hazelnut', 'mango', 'gingerbread'];

const flavours = [
  flavour('vanilla', 'cream', ['milk']),
  flavour('chocolate', 'brown', ['milk', 'soy']),
  flavour('strawberry', 'pink', ['milk']),
  flavour('hazelnut', 'gold', ['milk', 'nuts']),
  flavour('coffee', 'beige', ['milk']),
  flavour('lemon', 'yellow', []),
  flavour('mango', 'orange', [], 'summer'),
  flavour('raspberry', 'red', [], 'summer'),
  flavour('mint', 'green', ['milk'], 'summer'),
  flavour('melon', 'light green', [], 'summer'),
  flavour('cinnamon', 'copper', ['milk'], 'winter'),
  flavour('walnut', 'dark brown', ['milk', 'nuts'], 'winter'),
  flavour('gingerbread', 'amber', ['milk', 'wheat', 'egg'], 'winter')
];

export function menu(season) {
  return flavours
    .filter((one) => !one.season || one.season === season)
    .map(({ name, colour, allergens }) => ({ name, colour, allergens, favourite: favourites.includes(name) }));
}

function flavour(name, colour, allergens, season) {
  return { name, colour, allergens, season };
}
