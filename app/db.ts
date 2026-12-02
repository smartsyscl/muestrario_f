import { Pool } from 'pg';

let pool: Pool | undefined;

export function database() {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Missing DATABASE_URL');

  const url = new URL(connectionString);
  if (process.env.NODE_ENV === 'production') url.searchParams.set('sslmode', 'verify-full');
  pool = new Pool({
    connectionString: url.toString(),
    max: 3,
    connectionTimeoutMillis: 4000,
    statement_timeout: 5000,
    idleTimeoutMillis: 10000
  });
  pool.on('error', () => console.error('Conexión de pedidos interrumpida.'));
  return pool;
}
