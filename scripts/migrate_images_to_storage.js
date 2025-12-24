#!/usr/bin/env node
/**
 * Migration script: find products with data: URLs in `cover_url` or `gallery` and upload them
 * to Supabase Storage `products` bucket, then update DB records with public URLs.
 *
 * Usage: node scripts/migrate_images_to_storage.js    # prompts for confirmation
 *        node scripts/migrate_images_to_storage.js --yes   # run without prompt
 */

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
const env = await loadEnvLocal();
const SUPABASE_URL = env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_BUCKET = env.VITE_SUPABASE_BUCKET || process.env.VITE_SUPABASE_BUCKET || 'products';
const SUPABASE_KEY_FOR_ADMIN = SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY_FOR_ADMIN);
console.log('Using SUPABASE_URL=', SUPABASE_URL);
console.log('Using SUPABASE_BUCKET=', SUPABASE_BUCKET);
console.log('Using key:', SUPABASE_SERVICE_ROLE_KEY ? 'service_role' : 'anon (no service role present)');

function parseDataUrl(dataUrl) {
  const m = String(dataUrl || '').match(/^data:(.+);base64,(.*)$/);
  if (!m) return null;
  return { mime: m[1], b64: m[2] };
}

async function uploadBuffer(buffer, mime, pathPrefix) {
  const ext = (mime && mime.split('/')[1]) || 'png';
  const filePath = `${pathPrefix}/${Date.now()}_${Math.random().toString(36).slice(2,8)}.${ext}`;
  const { data, error } = await supabase.storage.from(SUPABASE_BUCKET).upload(filePath, buffer, { contentType: mime });
  console.log('upload response:', { filePath, data, error });
  if (error) throw error;
  const publicRes = await supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(filePath);
  console.log('getPublicUrl response:', publicRes);
  // support different return shapes across SDK versions
  const publicUrl = publicRes?.data?.publicUrl || publicRes?.publicUrl || null;
  if (!publicUrl) console.warn('Public URL missing for', filePath, publicRes);
  return publicUrl;
}

async function migrate() {
  console.log('Fetching products...');
  const { data: products, error } = await supabase.from('products').select('*').limit(1000);
  if (error) { console.error('Failed to fetch products', error); process.exit(1); }
  console.log(`Found ${products.length} products`);

  // verify storage bucket exists
  try {
    const { data: bucket, error: bucketErr } = await supabase.storage.getBucket(SUPABASE_BUCKET);
    if (bucketErr || !bucket) {
      console.error(`Storage bucket "${SUPABASE_BUCKET}" not found. Please create a public bucket named "${SUPABASE_BUCKET}" in Supabase Storage (or set VITE_SUPABASE_BUCKET in .env.local).`);
      process.exit(1);
    }
  } catch (e) {
    console.error('Could not verify storage bucket: ', e.message || e);
    process.exit(1);
  }

  const toChange = [];
  for (const p of products) {
    const updates = {};
    // cover_url
    if (p.cover_url && String(p.cover_url).startsWith('data:')) {
      const parsed = parseDataUrl(p.cover_url);
      if (parsed) {
        const buf = Buffer.from(parsed.b64, 'base64');
        const url = await uploadBuffer(buf, parsed.mime, `covers/${p.id}`);
        if (url) updates.cover_url = url;
        else console.error('Failed to upload cover for product', p.id);
      }
    }

    // gallery (array)
    if (Array.isArray(p.gallery) && p.gallery.length) {
      const gallery = [...p.gallery];
      let changed = false;
      for (let i = 0; i < gallery.length; i++) {
        const g = gallery[i];
        if (typeof g === 'string' && g.startsWith('data:')) {
          const parsed = parseDataUrl(g);
          if (parsed) {
            const buf = Buffer.from(parsed.b64, 'base64');
            const url = await uploadBuffer(buf, parsed.mime, `gallery/${p.id}`);
            if (url) {
              gallery[i] = url;
              changed = true;
            } else {
              console.error('Failed to upload gallery item', i, 'for product', p.id);
            }
          }
        }
      }
      if (changed) updates.gallery = gallery;
    }

    if (Object.keys(updates).length) {
      toChange.push({ id: p.id, updates });
    }
  }

  if (!toChange.length) {
    console.log('No embedded data URLs found; nothing to migrate.');
    return;
  }

  console.log('Planned changes for', toChange.length, 'products.');
  if (!process.argv.includes('--yes')) {
    const readline = await import('readline/promises');
    const { stdin: input, stdout: output } = await import('node:process');
    const rl = readline.createInterface({ input, output });
    const ans = await rl.question('Proceed to apply changes? (yes/no) ');
    rl.close();
    if (!ans || !String(ans).toLowerCase().startsWith('y')) {
      console.log('Aborted. No changes applied.');
      return;
    }
  }

  for (const item of toChange) {
    console.log('Updating product', item.id, item.updates);
    const { data, error } = await supabase.from('products').update(item.updates).eq('id', item.id);
    if (error) console.error('Update failed for', item.id, error);
    else console.log('Updated', item.id);
  }

  console.log('Migration completed.');
}

migrate().catch(err => { console.error('Migration error', err); process.exit(1); });
