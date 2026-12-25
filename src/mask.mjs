// Blanks out secrets before anything is written to disk.
//
// Agents print keys: they cat an .env file, echo a header, paste a connection string.
// Everything this project saves goes through here first, so the evidence folder is safe
// to keep, and safer to share.

export const BLANK = '[secret removed]';

const PATTERNS = [
  // whole private key blocks
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  // keys that announce themselves by how they start
  /\b(?:sk|rk|pk)[-_](?:ant|proj|live|test|or|svcacct|admin)[-_][A-Za-z0-9_-]{12,}/g,
  /\bsk-[A-Za-z0-9]{20,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bglpat-[A-Za-z0-9_-]{16,}/g,
  /\bnpm_[A-Za-z0-9]{30,}/g,
  /\bxox[abeoprs]-[A-Za-z0-9-]{10,}/g,
  /\b(?:gsk|hf|xai|r8|pplx|tvly|dop_v1|shpat|lin_api|ntn)[-_][A-Za-z0-9]{20,}/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}/g,
  /\bwhsec_[A-Za-z0-9]{20,}/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g
];

// Values that are only secret because of the name beside them. The name stays.
// The backslashes are for text inside JSON inside a log, where quotes and line ends are escaped.
const NAMED = [
  [/(\bauthorization\b["']?\s*[:=]\s*["']?(?:bearer|basic|token)\s+)[^\s"',;]+/gi, `$1${BLANK}`],
  [/(\b[\w.-]*(?:api[_-]?key|secret|passwd|password|access[_-]?token|refresh[_-]?token|auth[_-]?token|private[_-]?key|client[_-]?secret)\\?["']?\s*[:=]\s*)(\\?["'])(?!\s*\2)(?:(?!\2)[^\n]){6,}?\2/gi, `$1$2${BLANK}$2`],
  [/((?:^|\\n|["'])\s*(?:export\s+)?[A-Z][A-Z0-9_]*(?:KEY|SECRET|PASSWORD|PASSWD|TOKEN)\s*=\s*)(?!["'$\\]|\s*$)[^\s"'\\]{6,}/gm, `$1${BLANK}`],
  // the same in a command, after something else: cd app && API_KEY=abc node x.js
  [/([\s;&|(](?:export\s+)?[A-Z][A-Z0-9_]*(?:KEY|SECRET|PASSWORD|PASSWD|TOKEN)=)(?!["'$\\])[^\s"'\\;&|)]{6,}/g, `$1${BLANK}`],
  // without quotes, as in a settings file or a header. Only a value with a digit in it that ends there, or half of all code would go
  [/(\b[\w.-]*(?:api[_-]?key|secret(?:[_-]\w+)*|passwd|password|access[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|private[_-]?key)\s*[:=]\s*)(?=[^\s"'\\]*\d)[A-Za-z0-9+/_=~!@#%^&*-]{8,}(?=\s*(?:$|\\n|\\?["',}]))/gim, `$1${BLANK}`],
  [/(\bmachine\s+\S+\s+login\s+\S+\s+password\s+)[^\s"'\\]+/gi, `$1${BLANK}`],
  [/(\b[a-z][a-z0-9+.-]*:\/\/[^\s:@/]+:)[^\s:@/]+(?=@)/gi, `$1${BLANK}`]
];

export function maskText(text) {
  let clean = String(text);
  for (const pattern of PATTERNS) clean = clean.replace(pattern, BLANK);
  for (const [pattern, kept] of NAMED) clean = clean.replace(pattern, kept);
  return clean;
}

/** The same thing for anything JSON can hold. Names of fields are left alone unless they are keys themselves. */
export function maskSecrets(value) {
  if (typeof value === 'string') return maskText(value);
  if (Array.isArray(value)) return value.map(maskSecrets);
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([name, item]) => [maskText(name), maskSecrets(item)]));
  }
  return value;
}
