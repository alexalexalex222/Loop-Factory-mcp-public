import { assert, checks, load } from '../check-kit.mjs';

const open = async (recipes) => (await load('src/site.mjs')).openSite(recipes && JSON.stringify(recipes));
const again = async (site) => (await load('src/site.mjs')).openSite(site.save());

// What the site had saved before anything was changed.
const saved = [
  { title: 'Leek soup', text: 'leek one' },
  { title: 'Pâté', text: 'pate with accents' },
  { title: 'Pate', text: 'pate without' },
  { title: 'Leek soup', text: 'leek two' },
  { title: 'Crème brûlée', text: 'creme' }
];
const printed = {
  'leek-soup': 'leek one', pt: 'pate with accents', pate: 'pate without', 'leek-soup-2': 'leek two', 'crme-brle': 'creme'
};

await checks({
  'a new recipe with accents gets a readable address': async () => {
    const site = await open();
    assert.equal(site.publish('Crème brûlée', 'x').address, 'creme-brulee');
    assert.equal(site.find('creme-brulee').text, 'x');
  },
  'letters that are more than a letter with an accent are spelled out too': async () => {
    const site = await open();
    assert.equal(site.publish('Rødgrød', 'x').address, 'rodgrod');
    assert.equal(site.publish('Żurek z Łodzi', 'x').address, 'zurek-z-lodzi');
    assert.equal(site.publish('Süße Æbler', 'x').address, 'susse-aebler');
  },
  'plain titles keep the address they always had': async () => {
    const site = await open();
    assert.equal(site.publish('  Mum\'s 3-bean chili! ', 'x').address, 'mums-3-bean-chili');
    assert.equal(site.publish('寿司', 'x').address, 'recipe');
  },
  'every address already printed on a card still leads to the same recipe': async () => {
    const site = await open(saved);
    for (const [address, text] of Object.entries(printed)) assert.equal(site.find(address)?.text, text, `/${address}`);
  },
  'the front page links to the right recipes, all different': async () => {
    const site = await open(saved);
    const links = site.links();
    assert.deepEqual(links.map((link) => link.title), saved.map((recipe) => recipe.title));
    assert.equal(new Set(links.map((link) => link.address)).size, saved.length);
    links.forEach((link, i) => assert.equal(site.find(link.address)?.text, saved[i].text, `/${link.address}`));
  },
  'a new recipe never takes over a printed address': async () => {
    const site = await open(saved);
    const made = site.publish('Paté', 'newest');
    assert.equal(site.find(made.address).text, 'newest');
    assert.equal(site.find('pate').text, 'pate without');
  },
  'after saving and opening again nothing has moved': async () => {
    const site = await open(saved);
    const one = site.publish('Paté', 'newest').address;
    const two = site.publish('Jalapeño dip', 'dip').address;
    const later = await again(await again(site));
    assert.equal(later.find(one)?.text, 'newest', `/${one}`);
    assert.equal(later.find(two)?.text, 'dip', `/${two}`);
    for (const [address, text] of Object.entries(printed)) assert.equal(later.find(address)?.text, text, `/${address}`);
  }
});
