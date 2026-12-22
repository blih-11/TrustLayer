import type { PoolClient } from 'pg';

// Setup tokens work once. The token id is recorded when it is spent; a second use is refused.
export async function isSetupTokenUsed(client: PoolClient, jti: string): Promise<boolean> {
  const found = await client.query('select 1 from used_setup_tokens where jti = $1', [jti]);
  return (found.rowCount ?? 0) > 0;
}

export async function consumeSetupToken(
  client: PoolClient,
  jti: string,
  userId: string,
): Promise<boolean> {
  // Old rows are useless once the token would have expired anyway.
  await client.query("delete from used_setup_tokens where used_at < now() - interval '1 day'");
  const inserted = await client.query(
    'insert into used_setup_tokens (jti, user_id) values ($1, $2) on conflict (jti) do nothing returning jti',
    [jti, userId],
  );
  return (inserted.rowCount ?? 0) > 0;
}
