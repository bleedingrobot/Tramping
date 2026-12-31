// The two menus behind the map buttons: Layers, for what the map shows, and More, for what is used less often.
import { look } from './look.js';

/** The layers in the Layers menu, with short names. Each is also a switch in Settings, where it is explained. */
export const LAYERS = [
  ['Tracks', [
    ['tracks', 'All tracks', '<path d="M5 21c0-6 5-5 6-9s-2-6 3-9"/><path d="M17 21c0-5 3-6 3-10" stroke-dasharray="2.5 3"/>'],
    ['walked', 'Walked', '<path d="M4 20c6 0 3-7 8-7s3-8 8-8"/><circle cx="4" cy="20" r="1.5"/><circle cx="20" cy="5" r="1.5"/>'],
    ['recorded', 'GPS recordings', '<path d="M3 19c4 0 3-6 7-6s3-5 6-6" stroke-dasharray="2.5 3"/><circle cx="18.5" cy="5.5" r="2.5"/>'],
    ['planned', 'Planned tramps', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9.5h16M8 3v4M16 3v4M7.5 17c3 0 2-4 4.5-4s2 0 4.5 0"/>'],
    ['guided', 'Route Guides', '<path d="M3 12h16M14 7l5 5-5 5"/>'],
  ]],
  ['Places', [
    ['names', 'Hut names', '<path d="M12 4 4 10.5h2.5V16h11v-5.5H20zM5 20h14"/>'],
    ['waters', 'Water names', '<path d="M4 5l2.5 8L9 6l2.5 7L14 5M16.5 13l2-6 2 6M17.2 11h2.6M3 18.5q2.2-2 4.5 0t4.5 0 4.5 0 4.5 0"/>'],
    ['ends', 'Road ends', '<rect x="5" y="3" width="14" height="14" rx="2"/><path d="M10 13.5v-7h2.6a2 2 0 0 1 0 4H10M12 17v4"/>'],
    ['camps', 'Campsites', '<path d="M12 5 3 20h18zM12 5l-1.5-2M12 5l1.5-2M12 13l-4 7M12 13l4 7"/>'],
    ['falls', 'Waterfalls', '<path d="M4 4h5v11M14 4v11M9 4h6q3 0 5 2M4 20q2-2 4 0t4 0 4 0 4 0"/>'],
    ['dips', 'Hot springs', '<path d="M8 3q-2 2 0 4.5t0 4.5M15 3q-2 2 0 4.5t0 4.5M3 18q2.2-2 4.5 0t4.5 0 4.5 0 4.5 0"/>'],
    ['trout', 'Trout', '<path d="M3 12c2.5-4 5.5-5.5 8.5-5.5 2.8 0 4.8 1.5 6.3 3.5L21 7v10l-3.2-3c-1.5 2-3.5 3.5-6.3 3.5C8.5 17.5 5.5 16 3 12zM8 11v.2"/>'],
    ['caves', 'Glowworms, caves', '<path d="M3 20c.5-10 4-16 9-16s8.5 6 9 16M8.5 20c.2-5 1.5-8 3.5-8s3.3 3 3.5 8M3 20h18"/>'],
    ['coast', 'Lights, ships', '<path d="M9 9h6l1.5 11h-9zM9.5 4.5h5V9h-5zM6.5 5.5 3 4M6.5 8 3 9.5M17.5 5.5 21 4M17.5 8l3.5 1.5M4 20h16"/>'],
    ['relics', 'Old mines', '<path d="M4 5h16l-2.5 8h-11zM2.5 20.5h19"/><circle cx="8.5" cy="16.5" r="1.8"/><circle cx="15.5" cy="16.5" r="1.8"/>'],
    ['bridges', 'Bridges', '<path d="M2 16h20M6.5 20V5.5M17.5 20V5.5M2 10l4.5-4.5q5.5 9 11 0L22 10"/>'],
    ['tides', 'Tides', '<path d="M12 3v8M9 8l3 3 3-3M3 16q2.2-2 4.5 0t4.5 0 4.5 0 4.5 0M3 20.5q2.2-2 4.5 0t4.5 0 4.5 0 4.5 0"/>'],
    ['lost', 'Lost huts', '<path stroke-dasharray="3 2.5" d="M12 4 3 11.5h3V20h12v-8.5h3z"/>'],
    ['trees', 'Giant trees', '<path d="M12 21V11M12 15l3-2.5M12 13.5 9.5 11.5M8 15.5c-3 0-4.5-1.7-4.5-4 0-2 1.3-3.3 3.2-3.7C7 5 9 3 12 3s5 2 5.3 4.8c1.9.4 3.2 1.7 3.2 3.7 0 2.3-1.5 4-4.5 4M8 21h8"/>'],
    ['secrets', 'Mystery spots', '<path d="M12 2.5 21.5 12 12 21.5 2.5 12zM9.6 10a2.5 2.5 0 1 1 3.7 2.2q-1.3.7-1.3 2M12 16.8v.2"/>'],
    ['strange', 'Strange tales', '<path d="M5.5 21V10.5a6.5 6.5 0 0 1 13 0V21l-2.2-2-2.1 2-2.2-2-2.2 2-2.1-2zM9.7 10v1M14.3 10v1"/>'],
    ['wrecks', 'Plane wrecks', '<path d="M12 3c1 0 1.4 1 1.4 2.2V9l7 4v2l-7-2v4l2.2 1.7V20L12 19l-3.6 1v-1.3L10.6 17v-4l-7 2v-2l7-4V5.2C10.6 4 11 3 12 3z"/>'],
    ['origins', 'Name stories', '<path d="M12 6C9 4 6 4 3 4.5V19c3-.5 6-.5 9 1.5 3-2 6-2 9-1.5V4.5C18 4 15 4 12 6zM12 6v14.5"/>'],
    ['korero', 'Māori stories', '<path d="M3 4.5h18v12h-9.5L7 20.5v-4H3zM6.5 13l4-5 2.5 3 1.5-1.8 3 3.8"/>'],
    ['photos', 'Photos', '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>'],
    ['pins', 'Track notes', '<path d="M12 2.5 21.5 12 12 21.5 2.5 12zM12 7.5v5.5M12 16v.3"/>'],
    ['huntpins', 'My hunting', '<path d="M10.5 21v-5C6 15.5 3.5 11.5 4 4.5M4.3 9.5 8 6M13.5 21v-5c4.5-.5 7-4.5 6.5-11.5M19.7 9.5 16 6M10.5 21h3"/>'],
  ]],
  ['Colour the ground', [
    ['land', 'Access land', '<path d="M3 20V7M21 20V7M3 10h18M3 15h18M8 10v5M16 10v5"/>'],
    ['hunting', 'Hunting', '<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>'],
    ['steep', 'Steepness', '<path d="M2.5 20.5h19L15 4.5zM8 20.5 11 14l3 2.5 3-2"/>'],
    ['signal', 'Phone signal', '<path d="M5 20v-4M10 20v-8M15 20V8M20 20V4"/>'],
    ['iceage', 'Ice Age', '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9 4l3 2.5L15 4M9 20l3-2.5 3 2.5M3.8 11 7 9.2V5.6M20.2 13 17 14.8v3.6M20.2 11 17 9.2V5.6M3.8 13 7 14.8v3.6"/>'],
    ['rockmap', 'Rock', '<path d="M2 8q5-4 10 0t10 0M2 13.5q5-4 10 0t10 0M2 19q5-4 10 0t10 0"/>'],
  ]],
];

const chip = ([k, name, icon]) => `<button data-layer="${k}" aria-pressed="${look[k]}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${name}</span></button>`;

/**
 * layers and more are the menus and openers their buttons. flip(key) turns a layer on or off.
 * Pressing anything else in a menu, or another map button, puts it away.
 */
export function createMenus({ layers, more, tools, openers, flip }) {
  const list = layers.querySelector('.list'), menus = [[openers.layers, layers], [openers.more, more]];
  let from = null;
  const isOpen = () => !layers.hidden || !more.hidden;
  const draw = () => { list.innerHTML = LAYERS.map(([title, set]) => `<h3>${title}</h3><div class="chipgrid">${set.map(chip).join('')}</div>`).join(''); };
  function close() {
    if (!isOpen()) return;
    const held = layers.contains(document.activeElement) || more.contains(document.activeElement);
    for (const [b, m] of menus) { m.hidden = true; b.setAttribute('aria-expanded', 'false'); }
    if (held) from?.focus({ preventScroll: true });
  }
  for (const [b, m] of menus) {
    b.addEventListener('click', () => {
      const was = !m.hidden;
      close();
      if (was) return;
      if (m === layers) draw();
      m.hidden = false; m.scrollTop = 0; from = b;
      b.setAttribute('aria-expanded', 'true');
      m.querySelector('[data-shutmenu]').focus({ preventScroll: true });
    });
    m.addEventListener('click', async (e) => {
      const el = e.target.closest('button');
      if (!el) return;
      if (!el.dataset.layer) return close();
      await flip(el.dataset.layer);
      for (const x of list.querySelectorAll('[data-layer]')) x.setAttribute('aria-pressed', look[x.dataset.layer]); // one can turn another off
    }, true); // before the button does its own work, so what it opens finds the menu gone
  }
  tools.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !menus.some(([x]) => x === b)) close(); }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  return { isOpen, close };
}
