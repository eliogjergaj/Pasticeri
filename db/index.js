const { Pool, types } = require('pg');
require('dotenv').config();

// Return NUMERIC columns as JS numbers instead of strings (prices fit easily)
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));
// Return DATE columns as plain 'YYYY-MM-DD' strings (avoids timezone shifts)
types.setTypeParser(1082, (v) => v);

// DATABASE_URL locally; on Vercel the Supabase integration provides POSTGRES_URL (pooled connection)
let connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const useSsl = process.env.DATABASE_SSL === 'true' || (!process.env.DATABASE_URL && Boolean(process.env.POSTGRES_URL));

// When SSL is set here, drop sslmode/extra params from the URL: they would override the ssl option below
if (useSsl && connectionString) {
  const url = new URL(connectionString);
  url.searchParams.delete('sslmode');
  url.searchParams.delete('supa');
  connectionString = url.toString();
}

const pool = new Pool({
  connectionString,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: process.env.VERCEL ? 3 : 10, // serverless: keep few connections per instance
});

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
};
