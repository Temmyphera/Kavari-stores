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
  const supabase = createClient(SUPABASE_URL, SERVICE_KEY || '');

  const { data, error } = await supabase.from('products').select('*').eq('id', 4).limit(1).single();
  if (error) {
    console.error('Failed to fetch product:', error);
    process.exit(1);
  }
  console.log('Product 4 gallery:', JSON.stringify(data.gallery, null, 2));
})();