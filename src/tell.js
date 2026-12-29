// The people at home a plan can be emailed to, and the email itself. Addresses are typed once and kept in the person's own
// record, so they sync between their devices and never go into a link. The site sends nothing: it opens a filled-in email
// in the person's own mail, for them to check and send.
import { esc } from './look/stamps.js';
import { tellTime } from './home.js';

/** An address fit to send to, or ''. Nothing that could add another person or line to an email gets through. */
export const cleanEmail = (x) => { const s = typeof x === 'string' ? x.trim() : ''; return s.length <= 200 && /^[^\s@,;:<>()"?&\\]+@[^\s@,;:<>()"?&\\]+\.[^\s@,;:<>()"?&\\]{2,}$/.test(s) ? s : ''; };

/** The words of the email. data is what the link shows. */
export function letter(data, url) {
  const name = data.name || 'a tramp';
  return {
    subject: `Tramping plan: ${name}, due out ${tellTime(data.due)}`,
    body: `Hi,

Here is the plan for ${name}. It shows the way, the huts, and when to worry:
${url}

${data.total ? `${data.days?.length > 1 ? 'Whole trip' : 'The way'}: ${data.total}\n` : ''}Due out by: ${tellTime(data.due)}
If you have not heard from me by ${tellTime(data.alarm)}, call 111 and ask for the Police. Tell them what is on that page.

Please open the page before I go, and use its button to put that time in your calendar. Keep the link to yourself, as anyone who has it can see the page.

I will let you know when I am out.`,
  };
}
const query = (o) => Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
/** Gmail's own page for a new email, opened in the account the person signs in to the site with. For computers: on a phone it only shows the inbox. */
export const gmailLink = (me, to, { subject, body }) => `https://mail.google.com/mail/u/${encodeURIComponent(me)}/?${query({ fs: 1, tf: 'cm', to: to.join(','), su: subject, body })}`;
/** Opens whatever mail app the device uses. */
export const mailLink = (to, { subject, body }) => `mailto:${to.map((x) => encodeURIComponent(x).replace(/%40/g, '@')).join(',')}?${query({ subject, body: body.replace(/\n/g, '\r\n') })}`;

/** The people on a plan's list, with ticks. people() is the record's { id: { email, name } }. */
export function createTell({ people, newId, keep, toast }) {
  let typed = { email: '', name: '' }; // kept here so that a redraw loses nothing
  const ids = () => Object.keys(people()).sort((a, b) => label(a).localeCompare(label(b)));
  const label = (id) => people()[id].name || people()[id].email;
  const $ = (id) => document.getElementById(id);
  const chosen = (p) => ids().filter((id) => p.tell?.includes(id));
  const set = (p, list) => { if (list.length) p.tell = list; else delete p.tell; };
  function view(p) {
    const all = ids(), on = chosen(p);
    return `${all.length ? `<ul class="found people">${all.map((id) => `<li><label><input type="checkbox" data-tellpick="${esc(id)}"${on.includes(id) ? ' checked' : ''}><span><b>${esc(label(id))}</b>${people()[id].name ? `<small>${esc(people()[id].email)}</small>` : ''}</span></label><button class="x" data-telldrop="${esc(id)}" aria-label="Remove ${esc(label(id))}">×</button></li>`).join('')}</ul>` : ''}
      <form id="tellform" novalidate><label for="tell-email">${all.length ? 'Add someone else' : 'Their email address'}</label><input type="email" id="tell-email" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="name@example.com" value="${esc(typed.email)}">
      <label for="tell-name">Their name, if you like</label><input id="tell-name" autocomplete="off" placeholder="Mum" value="${esc(typed.name)}">
      <button class="alt">Save this person</button></form>`;
  }
  /** Saves what is typed in the form and ticks them. False if the address is not one. */
  function add(p) {
    const email = cleanEmail(typed.email);
    if (!email) {
      toast(typed.email.trim() ? 'That email address does not look right' : 'Type an email address first', typed.email.trim() ? 'Check it for a missing letter or a space.' : 'It is saved, so next time you only tick it.');
      $('tell-email')?.focus();
      return false;
    }
    const id = ids().find((x) => people()[x].email.toLowerCase() === email.toLowerCase()) ?? newId(), name = typed.name.trim().slice(0, 100) || people()[id]?.name || '';
    people()[id] = { email, name };
    set(p, [...new Set([...chosen(p), id])]);
    typed = { email: '', name: '' };
    keep();
    return true;
  }
  return {
    view, add,
    typing: () => !!typed.email.trim(),
    to: (p) => chosen(p).map((id) => people()[id].email),
    pick(p, id, on) { set(p, on ? [...new Set([...chosen(p), id])] : chosen(p).filter((x) => x !== id)); keep(); },
    drop(p, id) {
      if (!confirm(`Remove ${label(id)} from your saved people? You can add them again.`)) return false;
      pickOff(p, id);
      return true;
    },
    input(el) {
      if (el.id === 'tell-email') typed.email = el.value; else if (el.id === 'tell-name') typed.name = el.value; else return false;
      return true;
    },
  };
  function pickOff(p, id) { set(p, chosen(p).filter((x) => x !== id)); delete people()[id]; keep(); }
}
