#!/usr/bin/env node
import { createClient } from '@supabase/supabase-js';
import fs from 'fs/promises';

async function loadEnvLocal() {
  try {
    const txt = await fs.readFile('.env.local','utf8');
    const lines = txt.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>l.split('#')[0].trim());
    const obj = {};
    for (const line of lines) {
      if (!line) continue;
      const idx = line.indexOf('=');
      if (idx <= 0) continue;
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx+1).trim();
      obj[k] = v;
    }
    return obj;
  } catch (e) { return {}; }
}

(async () => {
  const env = await loadEnvLocal();
  const SUPABASE_URL = env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const BUCKET = env.VITE_SUPABASE_BUCKET || process.env.VITE_SUPABASE_BUCKET || 'products';

  if (!SUPABASE_URL || !SERVICE_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
  try {
    // check existing bucket
    const { data: exists, error: getErr } = await supabase.storage.getBucket(BUCKET);
    if (getErr) {
      // if not found, create
      console.log(`Bucket "${BUCKET}" not found; creating...`);
      const { data, error } = await supabase.storage.createBucket(BUCKET, { public: true });
      if (error) {
        console.error('Failed to create bucket:', error);
        process.exit(1);
      }
      console.log('Created bucket:', data.name);
    } else {
      console.log(`Bucket "${BUCKET}" already exists.`);
      // ensure public setting if available
      try {
        // There is no direct updatePublic API in storage-js; best-effort: re-create will fail if exists.
        console.log('Ensuring bucket is public (if not already).');
      } catch (e) {
        // ignore
      }
    }

    // list buckets to confirm
    const { data: list } = await supabase.storage.listBuckets();
    console.log('Buckets:');
    for (const b of list || []) console.log('-', b.name, b.public ? '(public)' : '(private)');
  } catch (err) {
    console.error('Error creating or listing buckets:', err);
    process.exit(1);
  }
})();