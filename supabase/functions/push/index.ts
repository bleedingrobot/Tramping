import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { createPushHandler } from './handler.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default, { auth: { persistSession: false } });
async function call(name: string, args: Record<string, unknown>) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw error;
  return data;
}

Deno.serve(createPushHandler({
  fetch,
  work: (key: string, offer: string | null) => call('push_work', { key, offer }),
  make: (key: string, public_key: string, private_key: unknown) => call('push_make', { key, public_key, private_key }),
  gone: (key: string, addresses: string[]) => call('push_gone', { key, addresses }),
}));
