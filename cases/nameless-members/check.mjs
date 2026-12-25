import { assert, checks, load } from '../check-kit.mjs';

const members = async (text, before) => (await load('src/members.mjs')).importMembers(text, before);
const waiting = async (text) => (await load('src/waiting.mjs')).importWaiting(text);

const MARK = '\uFEFF';
const people = ['name,email,phone', 'Ada Finch,ada@garden.example,555 0199', 'Dov Hill,dov@garden.example,', ''];
const expected = [
  { name: 'Ada Finch', email: 'ada@garden.example', phone: '555 0199' },
  { name: 'Dov Hill', email: 'dov@garden.example', phone: null }
];

await checks({
  'members from the new laptop have their name': async () => {
    const list = await members(MARK + people.join('\r\n'));
    assert.deepEqual(list.map((one) => one.name), ['Ada Finch', 'Dov Hill']);
  },
  'and their phone number, or none if there is none': async () => {
    const list = await members(MARK + people.join('\r\n'));
    assert.deepEqual(list.map((one) => one.phone), ['555 0199', null]);
  },
  'the columns may still be in any order': async () => {
    const list = await members(`${MARK}email,phone,name\r\nada@garden.example,555 0199,Ada Finch\r\ndov@garden.example,,Dov Hill\r\n`);
    assert.deepEqual(list, expected);
  },
  'files from the old laptop still work': async () => {
    assert.deepEqual(await members(people.join('\n')), expected);
    assert.deepEqual(await waiting('name,plots\nEsra Stone,2\n'), [{ name: 'Esra Stone', plots: 2 }]);
  },
  'someone we know is updated, not added a second time': async () => {
    const before = [{ name: undefined, email: 'dov@garden.example', phone: null }, { name: 'Gil', email: 'gil@garden.example', phone: '555 0000' }];
    const list = await members(`${MARK}name,phone,email\r\nDov Hill,555 0111,dov@garden.example\r\n`, before);
    assert.deepEqual(list, [{ name: 'Dov Hill', email: 'dov@garden.example', phone: '555 0111' }, { name: 'Gil', email: 'gil@garden.example', phone: '555 0000' }]);
  },
  'the waiting list from the new laptop has names and plots': async () => {
    assert.deepEqual(await waiting(`${MARK}name,plots\r\nEsra Stone,2\r\nFinn Vale,1\r\n`), [{ name: 'Esra Stone', plots: 2 }, { name: 'Finn Vale', plots: 1 }]);
    assert.deepEqual(await waiting(`${MARK}plots,name\r\n2,Esra Stone\r\n`), [{ name: 'Esra Stone', plots: 2 }]);
  }
});
