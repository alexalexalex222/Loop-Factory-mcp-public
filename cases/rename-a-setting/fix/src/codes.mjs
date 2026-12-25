import { upgrade, VERSION } from './upgrades.mjs';

/** A short text with the settings of the house, for others to use. */
export function makeCode({ beds, ...house }) {
  return Buffer.from(JSON.stringify({ version: VERSION, ...house })).toString('base64url');
}

/** These settings, with the ones from the code instead. */
export function useCode(settings, code) {
  const { beds, ...house } = upgrade(JSON.parse(Buffer.from(code, 'base64url').toString()));
  return { ...settings, ...house };
}
