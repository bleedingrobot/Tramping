// A notification on this phone or computer when someone sends a plan, even with the site closed. It is off until someone
// turns it on, and is kept per device. The sending is in supabase/functions/push, and showing it in src/sw.js.
const KEPT = 'notify:plans'; // whose sign-in it was turned on with, on this device
const APPLE = /iPhone|iPad/.test(globalThis.navigator?.userAgent ?? '');
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const WHY = {
  offline: 'This needs reception. Try again when you are online.', 'signed-out': 'Your sign-in has to be renewed. Try again in a minute.',
  blocked: 'Notifications are blocked for this site. Allow them in your browser\'s settings for the site, then try again.', none: 'This browser cannot show them.',
};

/** worker() gives this site's service worker registration, or nothing. */
export function createNotify({ asMe, account, toast, redraw, worker = () => navigator.serviceWorker?.getRegistration(), win = globalThis, store = globalThis.localStorage }) {
  let checked = '', busy = false;
  const can = () => 'PushManager' in win && 'Notification' in win;
  const owner = () => { try { return store.getItem(KEPT) ?? ''; } catch { return ''; } };
  const own = (email) => { try { if (email) store.setItem(KEPT, email); else store.removeItem(KEPT); } catch { /* storage blocked */ } };
  const isOn = () => can() && !!account.email && owner() === account.email && win.Notification.permission === 'granted';
  async function call(name, args) {
    const { client } = await asMe(), { data, error } = await client.rpc(name, args);
    if (error) throw error;
    return data;
  }
  async function subscribe() {
    const key = await call('push_public'), reg = await worker();
    if (!key || !reg) throw new Error('none');
    const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    const { endpoint, keys } = sub.toJSON();
    await call('save_push', { address: endpoint, p256dh: keys.p256dh, auth: keys.auth });
  }
  async function stop() {
    own('');
    const sub = await (await worker())?.pushManager.getSubscription();
    if (!sub) return;
    await call('drop_push', { address: sub.endpoint }).catch(() => {}); // an address that is no longer used is forgotten the next time one is sent
    await sub.unsubscribe();
  }
  async function turn(on) {
    if (busy) return;
    busy = true;
    try {
      if (!on) { await stop(); toast('Notifications are off', 'Plans still wait for you on the Plan tab.'); return; }
      if (await win.Notification.requestPermission() !== 'granted') throw new Error('blocked'); // first, while the browser still counts the press
      await subscribe();
      own(account.email); checked = account.email;
      toast('Notifications are on', 'This device will tell you when someone sends you a plan.');
    } catch (e) { toast(on ? 'Notifications are not on' : 'Not turned off', WHY[e.message] ?? 'Try again in a moment.'); } finally { busy = false; redraw(); }
  }
  return {
    isOn, can, turn,
    /** Once a visit: a browser changes its address now and then, and a device can change hands. */
    async check() {
      if (!can() || !account.email || checked === account.email || !owner()) return;
      checked = account.email;
      try { if (isOn()) await subscribe(); else if (owner() !== account.email) await stop(); } catch { checked = ''; }
    },
    /** Before signing out, so that the next person on this device isn't told about someone else's plans. */
    leave: () => (owner() ? Promise.race([stop().catch(() => {}), new Promise((ok) => setTimeout(ok, 3000))]) : Promise.resolve()),
    view() {
      if (!account.email) return '';
      const note = 'Get a notification when someone sends you a plan, even with the site closed. Set it on each device.';
      if (!can()) return `<h3>Plans sent to you</h3><p>${APPLE ? 'To get notifications on an iPhone or iPad, add this site to your Home Screen from the Share menu, then open it from there and come back to this page.' : 'This browser cannot show notifications. Plans still come up when you open the site.'}</p>`;
      return `<h3>Plans sent to you</h3><button class="switch" role="switch" aria-checked="${isOn()}" data-notify="${isOn() ? 'off' : 'on'}"><span>Notify me on this device<small>${note}</small></span><i></i></button>`;
    },
    /** Offered under the pop-up, to someone who has just been sent a plan. */
    offer: () => (can() && !isOn() && win.Notification.permission !== 'denied' ? '<button class="link" data-notify="on">Notify me on this device next time</button>' : ''),
  };
}
