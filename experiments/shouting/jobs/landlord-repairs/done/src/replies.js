import { hoursFor } from './hours.js';
import { tradeFor } from './trades.js';

const untilThen = {
  gas: 'Open the windows, touch no switches and wait outside',
  leak: 'Turn the water off at the tap under the sink',
  lock: 'If you feel unsafe, call us on 555 0190 at any hour',
  heating: 'We can lend you two heaters, just call 555 0190',
  mould: 'Keep the room aired and do not paint over it',
  pests: 'Keep food in closed boxes and take the rubbish out',
  oven: 'Switch it off at the wall and leave it off',
  key: 'Ask at the office for a spare key if you are locked out'
};

function when(hours) {
  if (hours === 0) return 'at once';
  if (hours === 24) return 'within 24 hours';
  return `within ${hours / 24} days`;
}

function whoPays({ kind, years }) {
  if (kind === 'key') return 'As the key was lost, the cost is yours';
  if (kind === 'pests' && years >= 1) {
    return 'After the first year the cost of this is yours';
  }
  return 'We pay for this';
}

export function replyTo(request) {
  const who = tradeFor(request.kind);
  const time = when(hoursFor(request));
  return [
    `Hello ${request.tenant}, the ${who} is coming ${time}`,
    untilThen[request.kind],
    whoPays(request)
  ].join('. ');
}
