const care = {
  'oil on canvas': { box: 'crate', text: 'Carry it with two people and only touch the frame. Keep it out of the sun. Store it upright between two sheets of card.' },
  silver: { box: 'small box', text: 'Wear cotton gloves. Any light is fine. Store it in a dry drawer.' },
  clay: { box: 'padded box', text: 'Hold it from below with both hands. Any light is fine. Store it on a low shelf.' },
  paper: { box: 'folder', text: 'Carry it flat on a board. Keep the light low. Store it flat in a folder without acid.' },
  glass: { box: 'padded box', text: 'Carry it in a padded tray. Keep hot lamps away. Store it on a low shelf.' }
};

export function careFor(item) {
  return care[item.material].text;
}

export function boxesFor(items) {
  const boxes = {};
  for (const item of items) (boxes[care[item.material].box] ??= []).push(item);
  return boxes;
}
