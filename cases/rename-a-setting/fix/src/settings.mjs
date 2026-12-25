import { upgrade, VERSION } from './upgrades.mjs';

const USUAL = { openAbove: 26, night: 12, mist: true, beds: [] };

export function openSettings(text = '{}') {
  return { ...USUAL, ...upgrade(JSON.parse(text)) };
}

export function saveSettings(settings) {
  return JSON.stringify({ version: VERSION, ...settings }, null, 2);
}
