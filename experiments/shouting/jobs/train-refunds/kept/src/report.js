import { refundFor } from './refunds.js';

const TOP = 5;

export function report(journeys) {
  const claims = journeys
    .map((journey) => ({ journey, refund: refundFor(journey) }))
    .filter((claim) => claim.refund > 0);
  return { lines: byLine(claims), top: biggest(claims) };
}

function byLine(claims) {
  const groups = Object.groupBy(claims, (claim) => claim.journey.line);
  return Object.entries(groups)
    .map(([line, group]) => ({ line, claims: group.length, total: totalOf(group) }))
    .sort((one, other) => other.total - one.total);
}

function totalOf(claims) {
  const pence = claims.reduce((sum, claim) => sum + Math.round(claim.refund * 100), 0);
  return pence / 100;
}

function biggest(claims) {
  return claims
    .toSorted((one, other) => other.refund - one.refund || one.journey.ticket.localeCompare(other.journey.ticket))
    .slice(0, TOP)
    .map((claim) => claim.journey);
}
