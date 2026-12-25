import { readRows } from './rows.mjs';

/** Read the member file and give the new list of members. */
export function importMembers(text, members = []) {
  const next = members.map((member) => ({ ...member }));

  for (const row of readRows(text)) {
    const member = { name: row.name, email: row.email, phone: row.phone || null };
    const known = next.find((one) => one.email === member.email);
    if (known) Object.assign(known, member);
    else next.push(member);
  }
  return next;
}
