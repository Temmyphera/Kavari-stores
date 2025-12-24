#!/usr/bin/env node
/*
  Cleanup script with dry-run and whitelist. Use with DATABASE_URL env var.
  Example: DATABASE_URL=postgres://... node scripts/cleanup_tables.js --dry

  Warning: This is potentially destructive. Use --dry first to see what would be dropped.
*/

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

async function run() {
  const dry = process.argv.includes('--dry');
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error('Missing DATABASE_URL environment variable.');
    process.exit(1);
  }

  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    const res = await client.query("SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = 'public';");
    const tables = (res.rows || []).map(r => r.tablename).sort();
    console.log('Public tables:', tables.join(', '));

    // default whitelist includes critical app tables; anything not in whitelist will be listed as candidate for removal
    const whitelist = ['products','categories','orders','sales','carts','archives'];
    const toConsider = tables.filter(t => !whitelist.includes(t));

    if (toConsider.length === 0) {
      console.log('Nothing to clean.');
      process.exit(0);
    }

    console.log('Tables not in whitelist (candidates for removal):', toConsider.join(', '));

    if (dry) {
      console.log('Dry run complete. No changes were made. To actually drop these tables, run without --dry (not recommended unless you have a backup).');
      process.exit(0);
    }

    const confirm = require('readline').createInterface({ input: process.stdin, output: process.stdout });
    confirm.question('Proceed to DROP the above tables? Type YES to proceed: ', async (answer) => {
      confirm.close();
      if (answer !== 'YES') { console.log('Aborted.'); process.exit(0); }
      for (const t of toConsider) {
        console.log('Dropping', t);
        await client.query(`DROP TABLE IF EXISTS ${t} CASCADE;`);
      }
      console.log('Done.');
      process.exit(0);
    });

  } catch (e) {
    console.error('Error:', e.message || e);
    process.exit(2);
  } finally {
    try { await client.end(); } catch (e) {}
  }
}

run();
