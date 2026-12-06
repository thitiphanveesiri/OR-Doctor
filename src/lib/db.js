import postgres from 'postgres';

// One pool per server instance. prepare:false keeps it compatible with pooled (pgbouncer) URLs.
const g = globalThis;
export const sql = g.__sql ?? (g.__sql = postgres(process.env.DATABASE_URL, { max: 3, prepare: false, idle_timeout: 20 }));
