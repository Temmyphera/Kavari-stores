import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

let supabase;
let _missing = false;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn("Missing Supabase env vars: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY");
  _missing = true;
  // lightweight stub that throws helpful errors at runtime
  const missingMsg = "Supabase not initialized. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local";
  const thrower = () => { throw new Error(missingMsg); };
  supabase = {
    auth: {
      signInWithPassword: async () => { thrower(); },
      signUp: async () => { thrower(); },
      signOut: async () => { thrower(); },
      getSession: async () => { thrower(); },
      getUser: async () => { thrower(); },
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } })
    },
    from: () => ({ select: async () => { thrower(); } })
  };
} else {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

export { supabase };

/* Auth convenience wrappers */
export async function signIn(email, password) {
  if (_missing) throw new Error("Supabase client not initialized. Check env vars.");
  const res = await supabase.auth.signInWithPassword({ email, password });
  // debug: log full response to help diagnose invalid login cases
  try { console.debug('signIn response', res); } catch (e) {}
  if (res.error) throw res.error;
  return res.data;
}

/* Storage helpers */
// small helper: reject a promise if it doesn't settle within `ms`
function withTimeout(promise, ms = 15000, message = 'Operation timed out') {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); })
  ]).finally(() => clearTimeout(timer));
}

// Upload a file-like object (File, Blob, Buffer) to a configurable bucket and return public url
export async function uploadFileToProducts(file, pathPrefix = 'products') {
  if (!file) return null;
  const BUCKET = import.meta.env.VITE_SUPABASE_BUCKET || 'products';
  const filename = `${pathPrefix}/${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
  // try to infer extension from mime type if available
  let ext = 'png';
  let contentType = 'image/png';
  let uploadTarget = file;

  // Node-style object returned by dataUrlToFile: { buffer, mime, ext, filename }
  if (file && file.buffer) {
    uploadTarget = file.buffer;
    contentType = file.mime || contentType;
    ext = file.ext || ext;
  } else {
    ext = (file.type && file.type.split('/')?.[1]) || 'png';
    contentType = file.type || `image/${ext}`;
  }

  const filePath = `${filename}.${ext}`;

  try {
    // supabase-js accepts File/Blob in browser and Buffer in Node
    const uploadPromise = supabase.storage.from(BUCKET).upload(filePath, uploadTarget, { upsert: false, contentType });
    const res = await withTimeout(uploadPromise, 20000, `Upload to ${BUCKET} timed out`);
    if (res.error) throw res.error;

    // getPublicUrl is synchronous; guard it just in case
    const { data: publicInfo, error: publicErr } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
    if (publicErr) throw publicErr || new Error('getPublicUrl failed');
    return publicInfo?.publicUrl || null;
  } catch (e) {
    console.warn('uploadFileToProducts failed for', filePath, 'bucket:', BUCKET, e);
    throw e;
  }
}

// Convert a data URL to a Blob (browser) or Buffer+meta (Node). Returns {file, mime, ext}
export async function dataUrlToFile(dataUrl, filenameHint = 'img') {
  if (!dataUrl || !dataUrl.startsWith('data:')) return null;
  const match = dataUrl.match(/^data:(.+);base64,(.*)$/);
  if (!match) return null;
  const mime = match[1];
  const b64 = match[2];
  const ext = mime.split('/')[1] || 'png';

  // Browser environment: create a File via fetch
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return new File([blob], `${filenameHint}.${ext}`, { type: mime });
  }

  // Node environment: return a Buffer and meta for upload
  const buff = Buffer.from(b64, 'base64');
  buff.type = mime;
  return { buffer: buff, mime, ext, filename: `${filenameHint}.${ext}` };
}

export async function signUp(email, password) {
  if (_missing) throw new Error("Supabase client not initialized. Check env vars.");
  const res = await supabase.auth.signUp({ email, password });
  try { console.debug('signUp response', res); } catch (e) {}
  if (res.error) throw res.error;
  return res.data;
}

export async function signOut() {
  if (_missing) throw new Error("Supabase client not initialized. Check env vars.");
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  return true;
}

// Debug helper: return current session + user, with timeout
export async function getCurrentSession() {
  if (_missing) return null;
  try {
    const res = await withTimeout(supabase.auth.getSession(), 8000, 'getSession timed out');
    return res?.data || null;
  } catch (e) {
    console.warn('getCurrentSession failed', e);
    return null;
  }
}

/* DB helpers (return data or throw on error) */
async function handleQuery(q) {
  if (_missing) throw new Error("Supabase client not initialized. Check env vars.");
  // guard queries from hanging indefinitely
  try {
    const { data, error } = await withTimeout(q, 15000, 'Database query timed out');
    if (error) throw error;
    return data;
  } catch (e) {
    console.warn('Database query failed or timed out', e);
    throw e;
  }
}

export async function fetchProducts() {
  return handleQuery(supabase.from("products").select("*").order("id", { ascending: false }));
}
export async function fetchCategories() {
  return handleQuery(supabase.from("categories").select("*").order("id", { ascending: false }));
}
export async function fetchOrders() {
  return handleQuery(supabase.from("orders").select("*").order("id", { ascending: false }));
}
export async function fetchSales() {
  return handleQuery(supabase.from("sales").select("*").order("id", { ascending: false }));
}
export async function fetchArchives() {
  return handleQuery(supabase.from("archives").select("*").order("id", { ascending: false }));
}

// helper: convert File -> data URL (string like "data:image/png;base64,...")
async function fileToDataUrl(file) {
  return await new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

export async function createProduct(payload) {
  try {
    const p = { ...payload };

    // Handle cover_file: upload to Storage and set cover_url
    if (p.cover_file) {
      try {
        let fileObj = p.cover_file;
        if (typeof p.cover_file === 'string' && p.cover_file.startsWith('data:')) {
          fileObj = await dataUrlToFile(p.cover_file, 'cover');
        }
        const url = await uploadFileToProducts(fileObj, 'covers');
        if (url) p.cover_url = url;
      } catch (e) {
        console.warn('Failed to upload cover_file', e);
      }
      delete p.cover_file;
    }

    // Convert gallery_files (array of File or data URLs) -> upload and store public URLs
    if (Array.isArray(p.gallery_files) && p.gallery_files.length) {
      const galleryUrls = [];
      for (const f of p.gallery_files) {
        try {
          let fileObj = f;
          if (typeof f === 'string' && f.startsWith('data:')) fileObj = await dataUrlToFile(f, 'gallery');
          const url = await uploadFileToProducts(fileObj, 'gallery');
          if (url) galleryUrls.push(url);
        } catch (e) {
          console.warn('Failed to upload gallery file', e);
        }
      }
      // only update `gallery` if we actually uploaded something to avoid overwriting existing gallery with []
      if (galleryUrls.length > 0) {
        p.gallery = Array.isArray(p.gallery) ? [...p.gallery, ...galleryUrls] : galleryUrls;
      }
      delete p.gallery_files;
    }

    // cover_url remains as public storage URL if set

    return await handleQuery(supabase.from("products").insert(p).select().single());
  } catch (err) {
    // existing fallbacks (missing schema etc.) remain
    throw err;
  }
}

export async function updateProduct(id, payload) {
  try {
    const p = { ...payload };

    if (p.cover_file) {
      try {
        let fileObj = p.cover_file;
        if (typeof p.cover_file === 'string' && p.cover_file.startsWith('data:')) {
          fileObj = await dataUrlToFile(p.cover_file, 'cover');
        }
        const url = await uploadFileToProducts(fileObj, 'covers');
        if (url) p.cover_url = url;
      } catch (e) {
        console.warn('Failed to upload cover_file', e);
      }
      delete p.cover_file;
    }

    if (Array.isArray(p.gallery_files) && p.gallery_files.length) {
      const galleryUrls = [];
      for (const f of p.gallery_files) {
        try {
          let fileObj = f;
          if (typeof f === 'string' && f.startsWith('data:')) fileObj = await dataUrlToFile(f, 'gallery');
          const url = await uploadFileToProducts(fileObj, 'gallery');
          if (url) galleryUrls.push(url);
        } catch (e) {
          console.warn('Failed to upload gallery file', e);
        }
      }
      // only merge/apply if we actually uploaded anything
      if (galleryUrls.length > 0) {
        p.gallery = Array.isArray(p.gallery) ? [...p.gallery, ...galleryUrls] : galleryUrls;
      }
      delete p.gallery_files;
    }
    return await handleQuery(supabase.from("products").update(p).eq("id", id).select().single());
  } catch (err) {
    throw err;
  }
}
export async function deleteProduct(id) {
  return handleQuery(supabase.from("products").delete().eq("id", id));
}

export async function createSalesBulk(records) {
  return handleQuery(supabase.from("sales").insert(records).select());
}
export async function createArchive(payload) {
  return handleQuery(supabase.from("archives").insert(payload).select().single());
}
export async function deleteAllSales() {
  return handleQuery(supabase.from("sales").delete());
}

export async function updateOrder(id, payload) {
  return handleQuery(supabase.from("orders").update(payload).eq("id", id).select().single());
}

export async function createCategory(name) {
  return handleQuery(supabase.from("categories").insert({ name }).select().single());
}
export async function deleteCategory(id) {
  return handleQuery(supabase.from("categories").delete().eq("id", id));
}

/* Auth change helper (returns unsubscribe function) */
export function onAuthChange(cb) {
  if (_missing) {
    const noop = () => {};
    return noop;
  }
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    cb(session?.user || null);
  });
  return () => data.subscription?.unsubscribe?.();
}

/* default compatibility export named 'db' used by existing code */
const db = {
  fetchProducts,
  fetchCategories,
  fetchOrders,
  fetchSales,
  fetchArchives,
  createProduct,
  updateProduct,
  deleteProduct,
  createSalesBulk,
  createArchive,
  deleteAllSales,
  updateOrder,
  createCategory,
  deleteCategory,
  onAuthChange
};

export default db;