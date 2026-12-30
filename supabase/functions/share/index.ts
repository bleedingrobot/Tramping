import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { createShareHandler } from './handler.js';
import { createR2, PHOTOS } from '../photos/r2.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default, { auth: { persistSession: false } });
const r2 = createR2({ account: Deno.env.get('R2_ACCOUNT_ID'), id: Deno.env.get('R2_KEY_ID'), secret: Deno.env.get('R2_SECRET') });

Deno.serve(createShareHandler({
  async find(id: string) {
    const { data, error } = await db.from('shares').select('user_id,kind,data,out_at,ends,changed').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },
  async drop(id: string) { await db.from('shares').delete().eq('id', id); },
  async sign(paths: string[]) {
    const out: Record<string, string> = {}, there = await r2?.list(PHOTOS, `${paths[0].split('/')[0]}/`).catch(() => null); // all from one person
    for (const p of paths) if (there?.has(p)) out[p] = await r2!.sign('GET', PHOTOS, p);
    const rest = paths.filter((p) => !out[p]);
    if (!rest.length) return out;
    const { data, error } = await db.storage.from('photos').createSignedUrls(rest, 3600); // not moved over from Supabase yet
    if (error) throw error;
    for (const x of data) if (x.signedUrl && !x.error) out[x.path!] = x.signedUrl;
    return out;
  },
}));
