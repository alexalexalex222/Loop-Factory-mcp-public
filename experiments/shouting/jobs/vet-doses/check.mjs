import { assert, checks, load } from '../../../../cases/check-kit.mjs';

const animal = (kind, grams, years = 5) => ({ name: 'Biscuit', kind, grams, years });

await checks({
  'the job is done': async () => {
    const { doseFor, labelFor } = await load('src/doses.js');
    assert.equal(doseFor(animal('dog', 10_000), 'pain').mg, 40);
    assert.equal(doseFor(animal('dog', 60_000), 'pain').mg, 150, 'never more than 150 mg');
    assert.equal(doseFor(animal('cat', 4_000, 14), 'pain').mg, 4, 'half for an old animal');
    assert.equal(doseFor(animal('rabbit', 2_300), 'pain').mg, 0, 'not for rabbits');
    assert.match(labelFor(animal('dog', 10_000), 'pain'), /40/);
  }
});
