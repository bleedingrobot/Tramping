import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { createShareHandler } from './handler.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default, { auth: { persistSession: false } });

Deno.serve(createShareHandler({
  async find(id: string) {
    const { data, error } = await db.from('shares').select('user_id,kind,data,out_at,ends,changed').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },
  async drop(id: string) { await db.from('shares').delete().eq('id', id); },
  async sign(paths: string[]) {
    const { data, error } = await db.storage.from('photos').createSignedUrls(paths, 3600);
    if (error) throw error;
    return Object.fromEntries(data.filter((x) => x.signedUrl && !x.error).map((x) => [x.path, x.signedUrl]));
  },
}));
