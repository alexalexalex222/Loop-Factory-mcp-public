export const refuse = (status, message) => ({ status, body: { message } });

export function refuseUnlessKeeper(user) {
  if (!user) return refuse(401, 'Please sign in');
  if (user.role !== 'keeper') return refuse(403, 'Only keepers can do that');
  return null;
}
