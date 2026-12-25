import { menu } from './menu.js';

export function safe(season, things) {
  return menu(season)
    .filter(({ allergens }) => !allergens.some((one) => things.includes(one)))
    .map(({ name }) => name);
}
