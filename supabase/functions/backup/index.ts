import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { createBackupHandler } from './handler.js';
import { BACKUPS, createR2, PHOTOS } from '../photos/r2.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default, { auth: { persistSession: false } });
const r2 = createR2({ account: Deno.env.get('R2_ACCOUNT_ID'), id: Deno.env.get('R2_KEY_ID'), secret: Deno.env.get('R2_SECRET') })!;
const R2_NAME: Record<string, string> = { photos: PHOTOS, backups: BACKUPS }, OLD_NAME: Record<string, string> = { photos: 'photos', backups: 'photo-backups' };

Deno.serve(createBackupHandler({
  async known(key: string) {
    const { data, error } = await db.rpc('backup_photos_known', { key });
    if (error) throw error;
    return data;
  },
  async done(key: string, result: unknown) {
    const { error } = await db.rpc('backup_photos_done', { key, result });
    if (error) throw error;
  },
  list: (bucket: string) => r2.list(R2_NAME[bucket]).catch((e: Error) => { throw new Error(`${R2_NAME[bucket]}: ${e.message}`); }),
  copy: (name: string, from: string, to: string) => r2.copy(name, R2_NAME[from], R2_NAME[to]),
  async bring(name: string, bucket: string) {
    const { data, error } = await db.storage.from(OLD_NAME[bucket]).download(name);
    if (error) throw error;
    await r2.put(R2_NAME[bucket], name, await data.arrayBuffer());
  },
}));
