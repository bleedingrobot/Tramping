// index.html asks for the first area's files before the scripts have run. This hands them over, once each.
/** fetch(), or the answer that is already on its way. */
export function grab(url) {
  globalThis.askEarly = () => {}; // too late for that now
  const soon = globalThis.early?.[url];
  if (!soon) return fetch(url);
  delete globalThis.early[url];
  return soon.then((r) => (r.ok ? r : fetch(url)), () => fetch(url));
}
