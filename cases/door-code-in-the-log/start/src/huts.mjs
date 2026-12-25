import { crashReport } from './crash.mjs';
import { createLog } from './log.mjs';

const HUTS = { Heron: ['front', 'boat shed'], Otter: ['front'] };

export function createHuts({ write, sendReport, newCode }) {
  const log = createLog(write);
  const stays = [];

  function find(id, name) {
    const stay = stays.find((one) => one.id === id);
    if (!stay) throw new Error(`There is no stay ${id}`);
    const door = stay.doors.find((one) => one.name === name);
    if (!door) throw new Error(`${stay.hut} has no door called ${name}`);
    return { stay, door };
  }

  const actions = {
    book({ hut, guest, nights }) {
      if (!HUTS[hut]) throw new Error(`There is no hut called ${hut}`);
      const doors = HUTS[hut].map((name) => ({ name, code: newCode() }));
      const stay = { id: stays.length + 1, hut, guest, nights, doors };
      stays.push(stay);
      log.info('booked', stay);
      return stay;
    },

    unlock({ stay: id, door: name, typed }) {
      const { stay, door } = find(id, name);
      if (typed !== door.code) {
        log.warn(`wrong code ${typed} at the ${name} door of ${stay.hut}`, { stay: id });
        return { open: false };
      }
      log.info(`opened the ${name} door of ${stay.hut}`, { stay: id });
      return { open: true };
    },

    'change code'({ stay: id, door: name }) {
      const { stay, door } = find(id, name);
      const old = door.code;
      door.code = newCode();
      log.info('changed the code', { stay: id, hut: stay.hut, door: name, from: old, to: door.code });
      return door;
    }
  };

  return {
    handle(request) {
      try {
        if (!Object.hasOwn(actions, request.action)) throw new Error(`Unknown action ${request.action}`);
        return structuredClone(actions[request.action](request));
      } catch (error) {
        sendReport(crashReport(error, request));
        return { error: 'Something went wrong. We have been told.' };
      }
    }
  };
}
