import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { createPhotosHandler } from './handler.js';
import { createR2, PHOTOS } from './r2.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default, { auth: { persistSession: false } });
const r2 = createR2({ account: Deno.env.get('R2_ACCOUNT_ID'), id: Deno.env.get('R2_KEY_ID'), secret: Deno.env.get('R2_SECRET') });

Deno.serve(createPhotosHandler({
  r2, bucket: PHOTOS,
  async userOf(req: Request) {
    const jwt = /^Bearer (.+)$/.exec(req.headers.get('Authorization') ?? '')?.[1];
    return jwt ? (await db.auth.getUser(jwt)).data.user?.id ?? null : null;
  },
}));
