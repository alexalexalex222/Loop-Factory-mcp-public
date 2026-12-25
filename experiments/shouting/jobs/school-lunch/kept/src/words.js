export const words = {
  noTeacher: (group) => `There is no teacher for group ${group}.`,

  missing: (part) => `The ${part} is missing. Please send the order again.`,
  parts: { day: 'day', child: 'name of the child', group: 'group', dish: 'dish' },
  badDay: (day) => `We can't read the day "${day}". Please write it like 2026-05-12.`,
  over: (day) => `${day} is over. Please pick another day.`,
  weekend: (day) => `${day} is in the weekend, when the kitchen is closed.`,
  tooLate: 'Orders for today are closed. Please order the day before.',
  noGroup: (group) => `We don't know group ${group}. Please check the letter from school.`,
  notOnMenu: ({ dish, day }) => `We don't cook ${dish} on ${day}. Please look at the menu.`,

  nothingToCook: 'No lunches are ordered. Enjoy the quiet morning!',
  cookLine: ({ count, dish }) => `${count} x ${dish}`,
  cookNote: ({ child, group, note }) => `  ${child} (${group}): ${note}`,

  noLunches: (child) => `${child} had no lunches, so there is nothing to pay.`,
  billTitle: (child) => `Lunches for ${child}`,
  billLine: ({ day, dish, price }) => `${day}  ${dish}  ${price}`,
  billTotal: (total) => `Total: ${total}`,
  howToPay: 'Please pay at the office or by bank card within 14 days.'
};
