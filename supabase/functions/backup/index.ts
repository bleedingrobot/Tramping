import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { createBackupHandler } from './handler.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default, { auth: { persistSession: false } });

Deno.serve(createBackupHandler({
  async todo(key: string) {
    const { data, error } = await db.rpc('backup_photos_todo', { key });
    if (error) throw error;
    return data;
  },
  async done(key: string, result: unknown) {
    const { error } = await db.rpc('backup_photos_done', { key, result });
    if (error) throw error;
  },
  async copy(name: string, from: string, to: string) {
    const { error } = await db.storage.from(from).copy(name, name, { destinationBucket: to });
    if (error) throw error;
  },
}));
