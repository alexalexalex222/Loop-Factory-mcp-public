// price: what the passenger paid, in pounds
// late: how many minutes after the planned time the train arrived
// travelled: false when the passenger stayed at home
export const journeys = [
  journey('A1042', 'Coast', 24.6, 35),
  journey('A1043', 'Coast', 8.4, 5),
  journey('A1057', 'Hill', 31, 72),
  journey('A1061', 'Valley', 3.2, 18),
  { ...journey('A1066', 'Hill', 12.8, 0), cancelled: true, travelled: false },
  { ...journey('A1070', 'Valley', 15.5, 40), cancelled: true }
];

function journey(ticket, line, price, late) {
  return { ticket, line, price, late, cancelled: false, travelled: true };
}
