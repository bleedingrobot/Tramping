import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { createWatchHandler } from './handler.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default, { auth: { persistSession: false } });
const links = () => db.from('watch_links'), routes = () => db.from('watch_routes');
// deno-lint-ignore no-explicit-any
const sure = async (job: any) => { const { data, error, count } = await job; if (error) throw error; return { data, count }; };

Deno.serve(createWatchHandler({
  async userOf(req: Request) {
    const jwt = /^Bearer (.+)$/.exec(req.headers.get('Authorization') ?? '')?.[1];
    return jwt ? (await db.auth.getUser(jwt)).data.user?.id ?? null : null;
  },
  links: {
    async tidy(before: number) {
      await sure(links().delete().is('user_id', null).lt('made', before));
      return (await sure(links().select('print', { count: 'exact', head: true }).is('user_id', null))).count ?? 0;
    },
    async add(row: { print: string; code: string; made: number }) { await sure(links().insert(row)); },
    async owner(print: string) { return (await sure(links().select('user_id').eq('print', print).maybeSingle())).data; },
    async claim(code: string, user: string, since: number) {
      const { data } = await sure(links().update({ user_id: user, code: null }).eq('code', code).is('user_id', null).gte('made', since).select('print'));
      if (!data.length) return false;
      await sure(links().delete().eq('user_id', user).neq('print', data[0].print)); // one watch each: the newest
      return true;
    },
    async has(user: string) { return ((await sure(links().select('print', { count: 'exact', head: true }).eq('user_id', user))).count ?? 0) > 0; },
    async drop(user: string) { await sure(links().delete().eq('user_id', user)); },
  },
  routes: {
    async list(user: string) { return (await sure(routes().select('id,name,km').eq('user_id', user).order('sent', { ascending: false }))).data; },
    async get(user: string, id: string) { return (await sure(routes().select('fit').eq('user_id', user).eq('id', id).maybeSingle())).data?.fit ?? null; },
    async put(user: string, row: Record<string, unknown>) { await sure(routes().upsert({ user_id: user, ...row })); },
    async drop(user: string, id: string) { await sure(routes().delete().eq('user_id', user).eq('id', id)); },
    async clear(user: string) { await sure(routes().delete().eq('user_id', user)); },
  },
}));
