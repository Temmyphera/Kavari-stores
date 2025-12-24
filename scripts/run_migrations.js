#!/usr/bin/env node
/*
  Run migrations locally against a Postgres DATABASE_URL (Supabase connection string).
  Usage:
    - Set env var: DATABASE_URL=postgres://... node scripts/run_migrations.js
    - Or run: node scripts/run_migrations.js --dry
*/

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

function readSql(name) {
  return fs.readFileSync(path.join(__dirname, '..', 'db', 'migrations', name), 'utf8');
}

async function run() {
  const dry = process.argv.includes('--dry') || process.argv.includes('-d');
  const dbUrl = process.env.DATABASE_URL;

  if (!dbUrl) {
    console.error('Missing DATABASE_URL environment variable. Get your Postgres connection string from Supabase project -> Settings -> Database -> Connection string.');
    process.exit(1);
  }

  const allSql = readSql('ALL_MIGRATIONS.sql');
  const addCat = readSql('add_category_id_to_products.sql');

  console.log('Read migrations. Dry run:', dry);

  if (dry) {
    console.log('--- ALL_MIGRATIONS.sql ---\n');
    console.log(allSql.slice(0, 2000));
    console.log('\n--- add_category_id_to_products.sql ---\n');
    console.log(addCat.slice(0, 2000));
    console.log('\nDry run complete. Use without --dry to apply.');
    process.exit(0);
  }

  console.log('About to run migrations against:', dbUrl);
  const confirm = require('readline').createInterface({ input: process.stdin, output: process.stdout });
  confirm.question('Proceed to run migrations? This will create missing tables and RLS policies. Type YES to proceed: ', async (ans) => {
    confirm.close();
    if (ans !== 'YES') {
      console.log('Aborted by user.');
      process.exit(0);
    }

    const client = new Client({ connectionString: dbUrl });
    try {
      await client.connect();
      console.log('Connected to DB. Running ALL_MIGRATIONS.sql...');
      await client.query(allSql);
      console.log('ALL_MIGRATIONS applied. Running add_category_id_to_products.sql...');
      await client.query(addCat);
      console.log('Migration complete.');
    } catch (e) {
      console.error('Migration failed:', e.message || e);
      process.exit(2);
    } finally {
      try { await client.end(); } catch (e) {}
      process.exit(0);
    }
  });
}

run();
