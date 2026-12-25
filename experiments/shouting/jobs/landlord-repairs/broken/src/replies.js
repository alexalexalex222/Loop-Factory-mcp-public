import { tradeFor } from './trades.js';

export function hoursFor(request) {
  switch (request.kind) {
    case 'gas':
      return 0;
    case 'leak':
    case 'lock':
      return 24;
    case 'heating':
      if (request.month >= 10 || request.month <= 3 || request.home.length) {
        return 24;
      }
      return 72;
    default:
      return 168;
  }
}

const advice = {
  gas: 'Open the windows and wait outside.',
  leak: 'Turn off the water until then.',
  lock: 'Call 555 0190 if you feel unsafe.',
  heating: 'We can lend you a heater.',
  mould: 'Keep the room aired.',
  pests: 'Keep food in closed boxes.',
  oven: 'Leave it switched off.',
  key: 'You can get a spare key at the office.'
};

export function replyTo(request) {
  const hours = hoursFor(request);
  const when = hours === 0 ? 'right now' : `within ${hours} hours`;
  const tenantPays = request.kind === 'key' || (request.kind === 'pests' && request.years >= 1);
  return `Hello ${request.tenant}, a ${tradeFor(request.kind)} will come ${when}. ${advice[request.kind]} ${tenantPays ? 'You pay for this repair.' : 'We pay for this repair.'}`;
}
