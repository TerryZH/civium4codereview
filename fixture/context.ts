export function buildContext(user: { id: string }) {
  const user_id = user.id;
  return { user_id };
}
