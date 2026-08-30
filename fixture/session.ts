export function getSessionUser(session: { user: { id: string } }) {
  const userId = session.user.id;
  return userId;
}
