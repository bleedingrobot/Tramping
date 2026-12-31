// The settings pages: one short list to start from, and a page for each kind of setting.
import { MAPS, SWITCHES, look } from './look.js';
import { low } from './low.js';

/** Which page each switch is on. */
export const GROUPS = {
  map: ['names', 'waters', 'tracks', 'walked', 'recorded', 'planned', 'guided', 'ends', 'camps', 'tides', 'falls', 'dips', 'bridges', 'trout', 'caves', 'coast', 'relics', 'lost', 'korero', 'wrecks', 'trees', 'strange', 'secrets', 'land', 'hunting', 'steep', 'signal', 'iceage', 'rock', 'rockmap', 'photos', 'pins', 'huntpins', 'origins'],
  light: ['light', 'weather', 'rivers', 'moods'],
  huts: ['stamps', 'press', 'orange', 'skyline', 'stars', 'birds', 'lostbirds', 'plants', 'histories', 'footprints', 'reports', 'then'],
  extras: ['today', 'climbs', 'glow', 'memories', 'around', 'badges', 'explorers', 'araroa', 'year', 'lines'],
  play: ['flyshots', 'music', 'stats', 'saver'],
  downloads: ['old'],
};
const TITLES = {
  map: ['What the map shows', 'Names, tracks, road ends, photos and more'],
  light: ['Light and weather on the 3D map', 'Moving sun, clouds and rivers'],
  huts: ['Huts and stamps', 'Stamps, views, night sky, birds, histories and routes'],
  extras: ['Tramping extras', 'Today, looking back, badges and your year'],
  play: ['Flybys, videos and screen saver', 'Photos, music and numbers'],
  downloads: ['Maps on this device', ''],
  account: ['Sign-in, notifications and Garmin', ''],
  backup: ['Backup', 'Save or load a copy of your record'],
  links: ['Links you have shared', ''],
};
const ICONS = {
  map: '<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20"/>',
  light: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  huts: '<path d="M12 4 3 11.5h3V20h12v-8.5h3zM10 20v-5h4v5"/>',
  extras: '<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M10 9v6l5-3z"/>',
  downloads: '<path d="M12 3v12M7 10.5l5 5 5-5M4 20.5h16"/>',
  ready: '<path d="M8 8V5.5a4 4 0 0 1 8 0V8M5 21V11a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v10zM9 21v-6h6v6M9 11.5h6"/>',
  account: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"/>',
  backup: '<path d="M4 4h13l3 3v13H4zM8 4v5h7V4M8 20v-6h8v6"/>',
  sos: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.3"/>',
  tour: '<path d="M12 21V4M12 5h7l2.5 2.5L19 10h-7M12 11H5l-2.5 2.5L5 16h7"/>',
  links: '<path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};
const GO = '<svg class="on" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const row = (to, icon, title, note) => `<li><button class="setrow" ${to}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg><span>${title}<small data-note="${icon}">${note}</small></span>${GO}</button></li>`;
const switches = (page) => GROUPS[page].map((k) => SWITCHES.find(([x]) => x === k))
  .map(([k, t, d]) => `<button class="switch" role="switch" aria-checked="${look[k]}" data-switch="${k}"><span>${t}<small>${d}</small></span><i></i></button>`).join('');

/** Low battery mode, and its dark screen while it is on. They are not among SWITCHES, as they change none of the other settings. */
const lowSwitches = () => [['on', 'Low battery mode', 'Flat map only, nothing moves, your position every 2 minutes, and downloads and syncing wait. Everything goes back when you turn it off.'], ...(low.on ? [['dark', 'Dark map and screen', 'Uses less power on most newer phones. Turn it off if it is hard to read in the sun.']] : [])]
  .map(([k, t, d]) => `<button class="switch" role="switch" aria-checked="${low[k]}" data-low="${k}"><span>${t}<small>${d}</small></span><i></i></button>`).join('');

/** The first page. notes gives the line under a row where it changes: { downloads, account, links }, already safe to show. */
function first(notes) {
  const page = (k) => row(`data-settings="${k}"`, k, TITLES[k][0], notes[k] ?? TITLES[k][1]);
  return `<button class="back" data-back>Done</button><h2>Settings</h2>
    ${lowSwitches()}
    <h3>Map style</h3><div class="styles">${MAPS.map(([k, t]) => `<button data-map="${k}" aria-pressed="${look.map === k}"><img src="/art/style-${k}.webp" width="480" height="300" alt="">${t}</button>`).join('')}</div>
    <p><small>Bright sun is easiest to read outdoors.</small></p>
    <h3>Maps and going offline</h3><ul class="setlist">${page('downloads')}${row('data-ready', 'ready', 'Get ready to go', 'Fetch the newest of everything before you leave')}</ul>
    <h3>If things go wrong</h3><ul class="setlist">${row('data-sos="first"', 'sos', 'Emergency guide', 'Your grid reference to read out, and what to do')}</ul>
    <h3>Show and hide</h3><ul class="setlist">${['map', 'light', 'huts', 'extras', 'play'].map(page).join('')}</ul>
    <h3>You and your record</h3><ul class="setlist">${['account', 'links', 'backup'].map(page).join('')}</ul>
    <h3>New here?</h3><ul class="setlist">${row('data-starttour', 'tour', 'Welcome tour', 'A quick look at huts, plans and saving maps')}</ul>
    <button class="link" data-lookreset>Put the map style and switches back to how they started</button>`;
}

/** One settings page. parts holds what only the rest of the site knows, as functions that give the inside of a page. */
export function settingsView(page, { notes, parts, msg = '' }) {
  if (!TITLES[page]) return first(notes());
  return `<button class="back" data-settings="first">Settings</button><h2 class="seth">${TITLES[page][0]}</h2>${msg}${parts[page]?.() ?? ''}${GROUPS[page] ? switches(page) : ''}`;
}
