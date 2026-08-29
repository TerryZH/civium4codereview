export function retryAccount(account: { id: string }) {
  const retry_count = 3;
  const account_id = account.id;
  return { retry_count, account_id };
}
