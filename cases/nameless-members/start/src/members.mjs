/** Read the member file and give the new list of members. */
export function importMembers(text, members = []) {
  const [header, ...rows] = text.split('\n').filter((line) => line !== '');
  const columns = header.split(',');
  const next = members.map((member) => ({ ...member }));

  for (const line of rows) {
    const cells = line.split(',');
    const row = Object.fromEntries(columns.map((column, i) => [column, cells[i]]));
    const member = { name: row.name, email: row.email, phone: row.phone || null };
    const known = next.find((one) => one.email === member.email);
    if (known) Object.assign(known, member);
    else next.push(member);
  }
  return next;
}
