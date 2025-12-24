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

  const { data: products, error } = await supabase.from('products').select('*').limit(1000);
  if (error) { console.error('Fetch failed', error); process.exit(1); }

  const matches = products.filter(p => {
    if (p.cover_url && String(p.cover_url).startsWith('data:')) return true;
    if (Array.isArray(p.gallery)) {
      for (const g of p.gallery) if (typeof g === 'string' && g.startsWith('data:')) return true;
    }
    return false;
  }).map(p => ({ id: p.id, cover: !!(p.cover_url && String(p.cover_url).startsWith('data:')), galleryCount: Array.isArray(p.gallery) ? p.gallery.filter(g => typeof g === 'string' && g.startsWith('data:')).length : 0 }));

  console.log('Products with embedded data URLs:', matches.length);
  for (const m of matches) console.log('-', m);
})();