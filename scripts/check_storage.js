#!/usr/bin/env node
import { createClient } from '@supabase/supabase-js';
import fs from 'fs/promises';

async function loadEnvLocal() {
  try {
    const txt = await fs.readFile('.env.local', 'utf8');
    const lines = txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.split('#')[0].trim());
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
  const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  const SUPABASE_BUCKET = env.VITE_SUPABASE_BUCKET || process.env.VITE_SUPABASE_BUCKET || 'products';
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.error('Missing Supabase env vars in .env.local or process.env');
    process.exit(1);
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  console.log('Using SUPABASE_URL=', SUPABASE_URL);
  console.log('Using SUPABASE_BUCKET=', SUPABASE_BUCKET);
  try {
    const { data, error } = await supabase.storage.listBuckets();
    if (error) {
      console.error('Error listing buckets:', error);
      process.exit(1);
    }
    console.log('Buckets:');
    for (const b of data || []) {
      console.log('-', b.name, b.public ? '(public)' : '(private)');
    }

    // Extra diagnostic: try fetching the specific bucket metadata
    try {
      const { data: bucketData, error: bucketErr } = await supabase.storage.getBucket(SUPABASE_BUCKET);
      if (bucketErr) {
        console.error(`getBucket("${SUPABASE_BUCKET}") error:`, bucketErr);
      } else {
        console.log(`getBucket("${SUPABASE_BUCKET}") returned:`, bucketData);
      }
    } catch (err) {
      console.error(`getBucket("${SUPABASE_BUCKET}") call failed:`, err);
    }
  } catch (err) {
    console.error('Failed to list buckets:', err);
    process.exit(1);
  }
})();
