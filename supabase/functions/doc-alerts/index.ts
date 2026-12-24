import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { createDocHandler } from './handler.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default, { auth: { persistSession: false } });
const table = () => db.from('doc_alerts');

Deno.serve(createDocHandler({
  fetch,
  key: () => (Deno.env.get('DOC_API_KEY') ?? Deno.env.get('Doc_api_key'))?.trim(), // the second is how it was first saved
  async get() {
    const { data, error } = await table().select('data,at').eq('id', 1).single();
    if (error) throw error;
    return data;
  },
  async claim(now: number, wait: number) {
    const { data, error } = await table().update({ tried: now }).eq('id', 1).lt('tried', now - wait).select('id');
    if (error) throw error;
    return data.length > 0;
  },
  async put(data: unknown, at: number) {
    const { error } = await table().update({ data, at }).eq('id', 1);
    if (error) throw error;
  },
}));
