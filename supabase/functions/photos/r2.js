// Cloudflare R2, where the pictures are kept, spoken to the way Amazon's S3 is. Every address made here is signed, good for
// a while and for one file only. The backup and share functions use this too. No library, so the tests can run it.
export const PHOTOS = 'tramping-photos', BACKUPS = 'tramping-photo-backups';
const text = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', text.encode(s)));
async function hmac(key, s) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? text.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, text.encode(s));
}
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const plain = (s) => s.replace(/&(lt|gt|quot|apos|amp);/g, (_, x) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[x]);

/** account, id and secret come from Cloudflare. Null if any is missing. */
export function createR2({ account, id, secret, fetch: get = fetch, now = Date.now }) {
  if (!account || !id || !secret) return null;
  const host = `${account}.r2.cloudflarestorage.com`;

  /** An address for one request. headers must then be sent just as given; query is for listing. */
  async function sign(method, bucket, name = '', { headers = {}, query = {}, secs = 3600 } = {}) {
    const at = new Date(now()).toISOString().replace(/[-:]|\.\d+/g, ''), day = at.slice(0, 8), scope = `${day}/auto/s3/aws4_request`;
    const all = Object.entries({ host, ...headers }).map(([k, v]) => [k.toLowerCase(), `${v}`.trim()]).sort(([a], [b]) => (a < b ? -1 : 1));
    const signed = all.map(([k]) => k).join(';');
    const q = Object.entries({ ...query, 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${id}/${scope}`, 'X-Amz-Date': at, 'X-Amz-Expires': secs, 'X-Amz-SignedHeaders': signed })
      .map(([k, v]) => [enc(k), enc(`${v}`)]).sort(([a], [b]) => (a < b ? -1 : 1)).map((x) => x.join('=')).join('&');
    const path = `/${bucket}${name ? `/${name.split('/').map(enc).join('/')}` : ''}`;
    const request = [method, path, q, ...all.map((x) => x.join(':')), '', signed, 'UNSIGNED-PAYLOAD'].join('\n');
    let key = `AWS4${secret}`;
    for (const part of [day, 'auto', 's3', 'aws4_request']) key = await hmac(key, part);
    return `https://${host}${path}?${q}&X-Amz-Signature=${hex(await hmac(key, ['AWS4-HMAC-SHA256', at, scope, await sha(request)].join('\n')))}`;
  }
  async function ask(method, bucket, name, { headers, query, body } = {}) {
    const { 'content-length': _, ...sent } = headers ?? {}; // signed, but fetch fills it in by itself
    const res = await get(await sign(method, bucket, name, { headers, query, secs: 300 }), { method, headers: sent, body });
    if (!res.ok) { const why = /<Code>([^<]*)/.exec(await res.text().catch(() => ''))?.[1]; throw new Error(`R2 said ${res.status} ${why ?? ''}`.trim()); }
    return res;
  }
  return {
    sign,
    /** Every file whose name begins so: a Map of name to size. */
    async list(bucket, prefix = '') {
      const all = new Map();
      for (let next = ''; ;) {
        const xml = await (await ask('GET', bucket, '', { query: { 'list-type': 2, prefix, ...(next && { 'continuation-token': next }) } })).text();
        if (!xml.includes('<ListBucketResult')) throw new Error('R2 gave no list');
        for (const [, x] of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) all.set(plain(/<Key>([\s\S]*?)<\/Key>/.exec(x)[1]), +/<Size>(\d+)/.exec(x)[1]);
        next = /<IsTruncated>true/.test(xml) ? plain(/<NextContinuationToken>([\s\S]*?)<\//.exec(xml)?.[1] ?? '') : '';
        if (!next) return all;
      }
    },
    async put(bucket, name, body) { await ask('PUT', bucket, name, { headers: { 'content-type': 'image/jpeg', 'content-length': body.byteLength }, body }); },
    async remove(bucket, name) { await ask('DELETE', bucket, name); },
    /** Copies one file between buckets without it leaving Cloudflare. */
    async copy(name, from, to) {
      const said = await (await ask('PUT', to, name, { headers: { 'x-amz-copy-source': `/${from}/${name.split('/').map(enc).join('/')}` } })).text();
      if (said.includes('<Error>')) throw new Error('R2 did not copy it'); // it can fail after saying 200
    },
  };
}
