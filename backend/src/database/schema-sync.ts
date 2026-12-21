/**
 * TypeORM `synchronize` rewrites the live database schema to match the entities on
 * every start, which can drop columns and data. It stays on for local development
 * and is off in production unless DB_SYNCHRONIZE=true is set on purpose (for
 * example once, to create the tables of an empty database).
 */
export function shouldSynchronizeSchema(env: { DB_SYNCHRONIZE?: string; NODE_ENV?: string }): boolean {
  const explicit = String(env.DB_SYNCHRONIZE ?? '')
    .trim()
    .toLowerCase();
  if (explicit === 'true') return true;
  if (explicit === 'false') return false;
  return env.NODE_ENV !== 'production';
}
