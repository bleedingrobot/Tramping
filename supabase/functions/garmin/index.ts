import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { createHandler } from './handler.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default, { auth: { persistSession: false } });
const table = () => db.from('garmin_links');

Deno.serve(createHandler({
  fetch,
  async userOf(req: Request) {
    const jwt = /^Bearer (.+)$/.exec(req.headers.get('Authorization') ?? '')?.[1];
    return jwt ? (await db.auth.getUser(jwt)).data.user?.id ?? null : null;
  },
  links: {
    async get(id: string) {
      const { data, error } = await table().select('key,token,token_ends').eq('user_id', id).maybeSingle();
      if (error) throw error;
      return data;
    },
    async put(id: string, row: { key: string; token: string; token_ends: number }) {
      const { error } = await table().upsert({ user_id: id, ...row });
      if (error) throw error;
    },
    async drop(id: string) {
      const { error } = await table().delete().eq('user_id', id);
      if (error) throw error;
    },
  },
}));
