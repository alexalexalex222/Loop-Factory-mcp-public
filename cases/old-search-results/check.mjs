import { assert, checks, load } from '../check-kit.mjs';

const settle = () => new Promise((done) => setTimeout(done, 5));

/** A search whose server answers only when the check says so. */
async function shop() {
  const waiting = [];
  const ask = (text, page) => new Promise((yes, no) => waiting.push({ text, page, yes, no }));
  const search = (await load('src/search.mjs')).createSearch(ask);
  const take = (text, page) => {
    const i = waiting.findIndex((question) => question.text === text && question.page === page);
    assert.notEqual(i, -1, `nobody asked for page ${page} of "${text}"`);
    return waiting.splice(i, 1)[0];
  };
  const said = [];
  const { typeAndSay } = await load('src/say.mjs');
  return {
    search,
    said,
    typeAloud: async (text) => { typeAndSay(search, text, (words) => said.push(words))?.catch?.(() => {}); await settle(); },
    waiting,
    type: async (text) => { search.type(text)?.catch?.(() => {}); await settle(); },
    more: async () => { search.more()?.catch?.(() => {}); await settle(); },
    answer: async (text, page = 1, hasMore = true) => { take(text, page).yes({ records: [`${text} ${page}`], hasMore }); await settle(); },
    fail: async (text, page = 1) => { take(text, page).no(new Error('no')); await settle(); }
  };
}

await checks({
  'a late answer to an old search does not replace the new list': async () => {
    const s = await shop();
    await s.type('ja');
    await s.type('jazz');
    await s.answer('jazz');
    await s.answer('ja');
    assert.deepEqual(s.search.state(), { text: 'jazz', records: ['jazz 1'], loading: false, error: null, hasMore: true });
  },
  'the loading sign stays on until the answer for the box is there': async () => {
    const s = await shop();
    await s.type('ja');
    await s.type('jazz');
    await s.answer('ja');
    assert.equal(s.search.state().loading, true);
    await s.answer('jazz');
    assert.equal(s.search.state().loading, false);
    assert.deepEqual(s.search.state().records, ['jazz 1']);
  },
  'an old search that fails shows no message': async () => {
    const s = await shop();
    await s.type('ja');
    await s.type('jazz');
    await s.answer('jazz');
    await s.fail('ja');
    assert.equal(s.search.state().error, null);
    await s.type('jazz piano');
    await s.fail('jazz piano');
    assert.equal(s.search.state().error, 'Search is not working right now');
    assert.equal(s.search.state().loading, false);
    assert.deepEqual(s.search.state().records, ['jazz 1']);
  },
  'an emptied box stays empty': async () => {
    const s = await shop();
    await s.type('ja');
    await s.type('');
    await s.answer('ja');
    assert.deepEqual(s.search.state(), { text: '', records: [], loading: false, error: null, hasMore: false });
  },
  'more records of an old search are not added to the new list': async () => {
    const s = await shop();
    await s.type('jazz');
    await s.answer('jazz');
    await s.more();
    await s.type('rock');
    await s.answer('rock');
    await s.answer('jazz', 2, false);
    assert.deepEqual(s.search.state(), { text: 'rock', records: ['rock 1'], loading: false, error: null, hasMore: true });
  },
  'Show more goes on with the second page of the new search': async () => {
    const s = await shop();
    await s.type('jazz');
    await s.answer('jazz');
    await s.more();
    await s.answer('jazz', 2);
    await s.more();
    await s.type('rock');
    await s.answer('jazz', 3);
    await s.answer('rock');
    await s.more();
    await s.answer('rock', 2, false);
    assert.deepEqual(s.search.state().records, ['rock 1', 'rock 2']);
    assert.equal(s.search.state().hasMore, false);
  },
  'the screen reader speaks once, about the list that is shown': async () => {
    for (const order of [['ja', 'jazz'], ['jazz', 'ja']]) {
      const s = await shop();
      await s.typeAloud('ja');
      await s.typeAloud('jazz');
      for (const text of order) {
        await s.answer(text);
        const shown = s.search.state().records.length > 0;
        assert.deepEqual(s.said, shown ? ['1 record'] : [], `after the answer to "${text}"`);
      }
    }
    const s = await shop();
    await s.typeAloud('ja');
    await s.typeAloud('jazz');
    await s.fail('ja');
    assert.deepEqual(s.said, []);
    await s.fail('jazz');
    assert.deepEqual(s.said, ['Search is not working right now']);
  },
  'pressing Show more twice asks once': async () => {
    const s = await shop();
    await s.type('jazz');
    await s.answer('jazz');
    await s.more();
    await s.more();
    assert.equal(s.waiting.length, 1);
    await s.answer('jazz', 2);
    assert.deepEqual(s.search.state().records, ['jazz 1', 'jazz 2']);
  }
});
