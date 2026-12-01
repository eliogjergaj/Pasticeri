// Creates all tables. Run with `npm run db:init` (add --reset to drop everything first)
const fs = require('fs');
const path = require('path');
const { pool } = require('./index');

(async () => {
  try {
    if (process.argv.includes('--reset')) {
      console.log('⚠️  Dropping existing tables...');
      await pool.query(`
        DROP TABLE IF EXISTS order_items, orders, customers, cake_options,
                             products, categories, admins, session CASCADE;`);
    }
    const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await pool.query(sql);
    console.log('✅ Database schema ready');
  } catch (err) {
    console.error('❌ Could not create schema:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
