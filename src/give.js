// Sending a copy of one plan to someone else who uses the site. They choose whether to add it, and then it is theirs:
// a change on either side stays there. Only what planCopy picks out is sent, never the rescue details or saved people.
// The table behind it can't be reached from a browser, only the functions in supabase/migrations/20261229030000_plan_offers.sql.
import { cleanEmail } from './tell.js';
import { esc } from './look/stamps.js';

const text = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
/** The parts of a plan another person gets. Its notes can hold anything, so they only go when asked for. */
export function planCopy(p, notes = false) {
  return {
    name: text(p.name, 200), region: text(p.region, 20), start: /^\d{4}-\d\d-\d\d$/.test(p.start) && !Number.isNaN(Date.parse(p.start)) ? p.start : '', notes: notes ? text(p.notes, 5000) : '',
    days: (Array.isArray(p.days) ? p.days : []).slice(0, 60).map((d) => ({
      legs: (Array.isArray(d?.legs) ? d.legs : []).slice(0, 60).map((l) => ({ from: text(l?.from, 100), to: text(l?.to, 100), hours: +l?.hours > 0 ? +l.hours : '', ...(Array.isArray(l?.via) && l.via.length && { via: l.via.filter((v) => Array.isArray(v) && v.length === 4 && v.every(Number.isFinite)).slice(0, 100) }) })),
    })),
  };
}
/** The id a plan gets when it is added, so that one offer can never be added twice, even from two devices. */
export const copyId = (offer) => `g${offer.replace(/-/g, '').toLowerCase()}`;
const say = (e) => {
  const m = e.message ?? '';
  return m === 'offline' ? 'Sharing needs reception. Try again when you are online.'
    : m === 'signed-out' ? 'Your sign-in has to be renewed. Try again in a minute, or sign in again from Settings.'
      : m === 'too-many' ? 'You have sent a lot of plans today. Try again tomorrow.' : 'Try again in a moment.';
};

/** The parts of a device's memory the pop-up needs: which offers it has already come up for. */
const SEEN = 'plans:seen';
const recall = () => { try { return JSON.parse(localStorage.getItem(SEEN)) ?? []; } catch { return []; } };
const remember = (ids) => { try { localStorage.setItem(SEEN, JSON.stringify(ids.slice(-200))); } catch { /* storage blocked: it comes up once a visit */ } };

/** known(id): whether a plan with this id is or was in the record. area(id): its name, or '' if there is none. add(plan): puts it in the record.
 * box: the pop-up's dialog. busy(): whether now is a bad time for it. look(plan, offer, sender): opens the page that shows an offer. left(): it has been turned down or is gone.
 * picture(area): a painting for the pop-up, or ''. extra(): more buttons for it. */
export function createGive({ asMe, account, people, saveEmail, toast, redraw, known, area, add, plural, when, box, busy: notNow = () => false, look = () => {}, left = () => {}, picture = () => '', extra = () => '' }) {
  let owner = '', offers = [], sent = [], others = null, asked = 0, busy = false, failed = false;
  const told = new Set(recall()), form = { on: new Set(), email: '', notes: false, about: '' };
  function settle() { // nothing asked for under another sign-in is shown
    if (owner === account.email) return;
    owner = account.email; offers = []; sent = []; others = null; asked = 0; failed = false; form.about = ''; if (box?.open) box.close();
  }
  async function call(name, args) {
    const { client } = await asMe(), { data, error } = await client.rpc(name, args);
    if (error) throw error;
    return data;
  }
  async function refresh(force = false) {
    settle();
    if (!owner || (!force && Date.now() - asked < 60000)) return;
    asked = Date.now();
    const mine = owner, before = JSON.stringify([offers, sent, others, failed]);
    try {
      const got = await Promise.all([call('plans_for_me'), call('plans_i_sent'), call('plan_people')]);
      if (mine !== account.email) return;
      const done = got[0].filter((o) => known(copyId(o.id))); // added here, but the site was not told at the time
      for (const o of done) call('answer_plan', { offer: o.id, added: true }).catch(() => {});
      offers = got[0].filter((o) => !done.includes(o) && area(o.data?.region)).map((o) => ({ ...o, data: planCopy(o.data, true) }));
      [, sent, others] = got;
      failed = false;
    } catch { if (mine !== account.email) return; asked = 0; failed = true; }
    if (JSON.stringify([offers, sent, others, failed]) !== before) redraw();
    if (wanted && !failed && !offers.some((o) => o.id === wanted)) { wanted = ''; toast('That plan is not waiting any more', 'You have already answered it, or it was taken back.'); left(); }
    pop();
  }

  // ---- The pop-up --------------------------------------------------------------
  let wanted = '', later;
  const facts = (d) => [area(d.region), plural(d.days.length, 'day'), d.start ? when(d.start) : 'no date yet'].join(', ');
  const seen = (list) => { for (const o of list) told.add(o.id); remember([...told]); };
  function show(o) { seen([o]); if (box?.open) box.close(); look({ ...o.data, id: copyId(o.id) }, o.id, o.sender); }
  /** Comes up once on each device for a plan that has arrived, as soon as nothing else has the screen. */
  function pop() {
    clearTimeout(later);
    settle();
    const asked = offers.find((o) => o.id === wanted), list = offers.filter((o) => !told.has(o.id));
    if (!asked && (!list.length || !box || box.open)) return;
    if (asked && box?.open) box.close();
    if (notNow()) { later = setTimeout(pop, 2000); return; }
    if (asked) { wanted = ''; show(asked); return; }
    const [o] = list, one = list.length === 1, art = picture(o.data.region);
    box.innerHTML = `${art ? `<div class="pic" style="background-image:url('${esc(art)}')"></div>` : ''}<div class="in"><h2 id="gift-t" tabindex="-1">${one ? `${esc(o.sender)} has sent you a plan` : `You have been sent ${list.length} plans`}</h2>
      ${one ? `<p><b>${esc(o.data.name || 'Untitled plan')}</b><small>${esc(facts(o.data))}</small></p>` : `<ul>${list.map((x) => `<li><button class="alt" data-givelook="${esc(x.id)}"><b>${esc(x.data.name || 'Untitled plan')}</b><small>${esc(x.sender)}. ${esc(facts(x.data))}</small></button></li>`).join('')}</ul>`}
      <div class="acts"><button class="alt" data-givelater>Later</button>${one ? `<button class="go" data-givelook="${esc(o.id)}">See the plan</button>` : ''}</div>${extra()}</div>`;
    seen(list);
    box.showModal();
    box.querySelector('h2').focus();
  }

  // ---- Sending ---------------------------------------------------------------
  const start = (p) => { settle(); if (form.about !== p.id) Object.assign(form, { on: new Set(), email: '', notes: false, about: p.id }); };
  const tick = (attr, on, title, note = '') => `<li><label><input type="checkbox" ${attr}${on ? ' checked' : ''}><span><b>${esc(title)}</b>${note ? `<small>${note}</small>` : ''}</span></label></li>`;
  const row = (r, name = '') => `<li><span class="who"><b>${esc(r.who)}</b><small>${name ? `${esc(name)}. ` : ''}${r.added ? 'Added to their plans' : 'Sent, not added yet'}</small></span><button class="link" data-giveback="${esc(r.id)}">${r.added ? 'Clear' : 'Take back'}</button></li>`;
  function view(p) {
    start(p);
    const top = '<button class="back" data-toplan>Back to the plan</button><h2>Share this plan</h2>';
    if (!account.email) return `${top}<p>Sign in with Google to send this plan to someone else who uses the site.</p><button class="alt" data-settings="account">Go to sign in</button>`;
    const went = sent.filter((r) => r.about === p.id), saved = Object.values(people()).filter((x) => x.email.toLowerCase() !== account.email.toLowerCase());
    return `${top}<p>They get their own copy to add to their plans. If you change yours later, send it again.</p>
      <form id="giveform" novalidate><h3>People on the site</h3>${others?.length ? `<ul class="found people">${others.map((x) => tick(`data-givepick="${esc(x.id)}"`, form.on.has(x.id), x.name)).join('')}</ul>` : `<p>${others ? 'Nobody else has signed up yet.' : failed ? 'The list needs reception. Try again when you are online.' : 'Fetching the list…'}</p>`}
      <label for="give-email">Or type an email address</label><input type="email" id="give-email" list="give-saved" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="name@example.com" value="${esc(form.email)}">
      <datalist id="give-saved">${saved.map((x) => `<option value="${esc(x.email)}">${esc(x.name)}</option>`).join('')}</datalist>
      <p><small>Use the Google address they sign in with. If they are new here, the plan waits for them for 60 days.</small></p>
      ${p.notes?.trim() ? `<ul class="found people">${tick('data-givenotes', form.notes, 'Send my notes too', esc(p.notes.trim().slice(0, 80)) + (p.notes.trim().length > 80 ? '…' : ''))}</ul>` : ''}
      <button class="go"${busy ? ' disabled' : ''}>${busy ? 'Sending…' : 'Send the plan'}</button></form>
      <p><small>It goes with its name, first day, stops and hours. Your phone numbers, car, people at home and gear list stay with you. The site sends no email. A pop-up tells them when they next open the site.</small></p>
      ${went.length ? `<h3>Sent to</h3><ul class="found people">${went.map((r) => row(r)).join('')}</ul>` : ''}`;
  }
  async function send(p) {
    if (busy) return;
    start(p);
    const email = cleanEmail(form.email).toLowerCase(), to = [...form.on].filter((id) => others?.some((x) => x.id === id));
    if (form.email.trim() && !email) return toast('That email address does not look right', 'Check it for a missing letter or a space.');
    if (email === account.email.toLowerCase()) return toast('That is your own address', 'Type the address of the person you want to send it to.');
    if (!to.length && !email) return toast('Choose who to send it to', 'Tick someone, or type their email address.');
    if (!p.days.some((d) => d.legs.some((l) => l.to))) return toast('This plan has no stops yet', 'Add some before you send it.');
    busy = true; redraw();
    try {
      await call('send_plan', { people: to, emails: email ? [email] : [], plan_id: p.id, plan: planCopy(p, form.notes) });
      if (email) saveEmail(email);
      form.on.clear(); form.email = '';
      toast('Plan sent', 'They will see it when they next open the site.');
      await refresh(true);
    } catch (e) { toast('The plan was not sent', say(e)); } finally { busy = false; redraw(); }
  }
  async function takeBack(id) {
    const r = sent.find((x) => x.id === id);
    try {
      await call('take_back_plan', { offer: id });
      sent = sent.filter((x) => x.id !== id);
      toast(r?.added ? 'Cleared from your list' : 'Taken back', r?.added ? 'They keep the copy they added.' : '');
      redraw();
    } catch (e) { toast('Nothing has changed', say(e)); }
  }

  // ---- Being sent one ----------------------------------------------------------
  /** The plans waiting for an answer, for the top of the Plan tab. */
  function inbox() {
    settle();
    return offers.map(({ id, sender, data: d }) => {
      const stops = d.days.flatMap((x) => x.legs.flatMap((l, i) => (i ? [l.to] : [l.from, l.to]))).filter((s, i, all) => s && s !== all[i - 1]);
      return `<div class="msg offer"><p><b>${esc(sender)} has sent you a plan</b><br>${esc(d.name || 'Untitled plan')}<br><small>${esc(facts(d))}</small></p><p><small>${esc(stops.join(', '))}</small></p>
        <button class="go" data-givelook="${esc(id)}">See the plan</button><button class="alt" data-giveadd="${esc(id)}">Add to my plans</button><button class="link" data-giveno="${esc(id)}">No thanks</button></div>`;
    }).join('');
  }
  async function answer(id, yes) {
    const o = offers.find((x) => x.id === id);
    if (!o) { toast('That plan is not waiting any more', 'You have already answered it, or it was taken back.'); return left(); }
    if (yes) { // kept here first, so it is safe even if the site can't be told until later
      offers = offers.filter((x) => x !== o);
      add({ ...o.data, id: copyId(o.id) });
      toast('Added to your plans', 'This copy is yours to change.');
      call('answer_plan', { offer: id, added: true }).catch(() => {});
      return;
    }
    try { await call('answer_plan', { offer: id, added: false }); offers = offers.filter((x) => x !== o); left(); redraw(); } catch (e) { toast('It is still here', say(e)); }
  }
  return {
    refresh, view, send, inbox,
    /** The plans waiting for an answer, as they would be added. offer is what givelook takes. */
    waiting() { settle(); return offers.map((o) => ({ ...o.data, id: copyId(o.id), offer: o.id, sender: o.sender })); },
    /** Opens one offer, from a press on its notification, as soon as it is here. */
    want(id) { wanted = id; return refresh(true); },
    note: (p) => { settle(); const n = sent.filter((r) => r.about === p.id).length; return n ? `Sent to ${n}` : 'With others on the site'; },
    /** Everything sent, for Settings, so that it can be taken back after the plan itself is gone. */
    all(nameOf) { settle(); return sent.length ? `<h3>Plans you have sent</h3><ul class="found people">${sent.map((r) => row(r, nameOf(r.about) || 'A plan you deleted')).join('')}</ul>` : ''; },
    input(el) { if (el.id !== 'give-email') return false; form.email = el.value; return true; },
    tick(el) {
      if ('givenotes' in el.dataset) form.notes = el.checked;
      else if (el.dataset.givepick) { if (el.checked) form.on.add(el.dataset.givepick); else form.on.delete(el.dataset.givepick); } else return false;
      return true;
    },
    /** Handles a press. Returns whether it was one of these buttons. */
    press(d) {
      if (d.giveback) takeBack(d.giveback); else if (d.giveadd) answer(d.giveadd, true); else if (d.giveno) answer(d.giveno, false); else if ('givelater' in d) { box.close(); toast('It is there when you want it', 'At the top of the Plan tab.'); } else if (d.givelook) { const o = offers.find((x) => x.id === d.givelook); if (o) show(o); } else return false;
      return true;
    },
  };
}
