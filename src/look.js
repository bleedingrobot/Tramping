// The choices on the settings pages (src/settings.js): how the site is dressed, kept per device.
import { low, still } from './low.js';

const KEY = 'look';
const DEFAULTS = { map: 'dawn', stamps: true, press: true, skyline: true, lines: true, year: true, light: true, weather: true, rivers: true, moods: true, saver: true, around: true, stars: true, orange: true, names: true, waters: true, tracks: true, walked: true, recorded: true, planned: false, old: true, guided: true, ends: true, camps: true, tides: true, falls: true, dips: true, bridges: true, huntpins: true, caves: true, coast: true, relics: true, lost: true, korero: true, explorers: true, wrecks: true, trees: true, strange: true, secrets: true, trout: true, land: false, hunting: false, steep: false, climbs: true, glow: true, signal: false, iceage: false, lostbirds: true, rock: true, rockmap: false, photos: true, pins: true, origins: true, badges: true, birds: true, araroa: true, plants: true, histories: true, footprints: true, reports: true, then: true, today: true, memories: true, flyshots: true, music: true, stats: true };
export const look = { ...DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  for (const k of Object.keys(DEFAULTS)) if (typeof saved[k] === typeof DEFAULTS[k]) look[k] = saved[k];
  if (!['dawn', 'swiss', 'sun', 'treasure'].includes(look.map)) look.map = 'dawn';
} catch { /* storage blocked */ }

export const MAPS = [['dawn', 'Dawn'], ['swiss', 'Swiss mist'], ['sun', 'Bright sun'], ['treasure', 'Treasure map']];
export const SWITCHES = [
  ['stamps', 'Hut stamps', 'A stamp for each hut, dated when you bag it'],
  ['press', 'Bagging animation', 'Press the stamp down when you bag a hut'],
  ['skyline', 'View from the hut', 'The ridges you would see from the door, on each hut page'],
  ['around', 'What am I looking at?', 'Names the peaks and huts around you, turning with your phone. Under More beside the map.'],
  ['stars', 'Night sky', 'The stars, moon and Milky Way over the hills, on each hut page and for each night of a plan'],
  ['lines', 'Line print', 'Your range drawn in lines, to save or print any time'],
  ['year', 'Your tramping year', 'Your huts, climb and best day as cards to share'],
  ['light', 'Moving sun', 'Slide from dawn to night on the 3D map and watch the shadows'],
  ['weather', 'Weather on the 3D map', 'Cloud, mist, storm and snow, or what the forecast says now'],
  ['rivers', 'Moving rivers', 'Rivers catch the light and flow on the 3D map, and run high and brown in a storm. Lines © OpenStreetMap contributors and LINZ.'],
  ['moods', 'Paintings that follow the light', 'Lamps lit in your huts after dark, and snow on them when it snows on the map'],
  ['saver', 'Screen saver starts by itself', 'After 3 minutes untouched. Screen saver, under More beside the map, plays it any time.'],
  ['orange', 'Orange for bagged huts only', 'Keeps hut orange for huts you have and the main button'],
  ['names', 'Hut names on the map', 'Turn off to see more of the ground'],
  ['waters', 'River, lake and sea names', 'Written along the water on both maps. The topo map has its own once you are close enough to read them.'],
  ['tracks', 'Tracks on the map', 'Solid lines are formed tracks. Dashed lines are routes: rougher, and often unmarked. Dotted lines are unofficial routes that are not on the Topo50 map or in DOC\'s records, from © OpenStreetMap contributors, NZ Route Guides, LINZ\'s 1999 maps or your own GPS recordings.'],
  ['walked', 'Colour in tracks you have walked', 'Orange for every stretch your recorded tramps have covered'],
  ['recorded', 'GPS recordings on the map', 'The lines of your recorded tramps, and the orange they colour in. Turn it off to see which tracks are mapped underneath.'],
  ['planned', 'Planned tramps on the map', 'Every tramp you have planned in the area, each in its own colour, with any plan someone has sent you. Tap one to open it. A key on the map says what solid, dashed and dotted parts are. Tramps that are over are left out.'],
  ['guided', 'Route Guides on the map', 'Blue-green lines someone has written up, and the few dotted ones from NZ Route Guides. Turn it off to see which tracks are mapped underneath. There are arrows where someone has said which way to go. Close arrows mean one way.'],
  ['old', 'Show old maps', 'A button on the topo map that slides between today and 1939 to 1999. Turning it off also takes the saved ones off this device.'],
  ['ends', 'Road ends on the map', 'A sign at each car park or track start, and the roads to them on the 3D map, dark brown with their names'],
  ['camps', 'Campsites on the map', 'A tent sign at each DOC campsite. Any you added always show'],
  ['tides', 'Tide signs on the map', 'A sign at each crossing and beach where the tide decides when you can pass'],
  ['falls', 'Waterfalls', 'A sign at each waterfall on LINZ\'s maps, to tick off when you have been there'],
  ['lost', 'Lost huts', 'A faint sign where a hut used to stand, with its story where there is one'],
  ['secrets', 'Mystery spots', 'Places beside tracks that show on the maps only once you have walked past them'],
  ['strange', 'Strange tales', 'A sign where each ghost story, lost bird and strange beast is said to have been, to read about in a hut at night'],
  ['wrecks', 'Plane wrecks', 'A sign where an aircraft came down in the ranges, with its story and the people aboard'],
  ['korero', 'Māori stories', 'A sign at each mountain, river and lake with a story its own iwi have published'],
  ['dips', 'Hot springs and swimming', 'A sign at each hot spring and known swimming spot, to tick off when you have been there'],
  ['caves', 'Glowworms and caves', 'A sign at each good place to see glowworms, easy cave and guided cave, to tick off when you have been there'],
  ['coast', 'Lighthouses and shipwrecks', 'A sign at each lighthouse and known wreck, with its story, to tick off when you have been there'],
  ['relics', 'Old tramways and mines', 'A sign at old bush tramways, gold diggings and mines, with their stories, to tick off when you have been there'],
  ['trees', 'Giant and famous trees', 'A sign at some of the biggest, oldest and best known trees, to tick off when you have been there'],
  ['bridges', 'Swingbridges and cableways', 'A sign at each footbridge, swingbridge, walkwire and cableway on a track, to tick off when you have crossed it'],
  ['trout', 'Trout near huts', 'A sign on rivers and lakes near huts that hold trout, with the licence you need and a link to the rules'],
  ['land', 'Public access land', 'Shades land you have a right to walk on, on both maps. Tap a spot to see what it is.'],
  ['hunting', 'Hunting areas', 'Shades where DOC lets people hunt with a permit, on both maps. Tap a spot to see its rules. Other ground colours step aside while this is on.'],
  ['steep', 'Colour the maps by steepness', 'Yellow for steep ground through to dark purple for the steepest, on both maps. Tap a spot to see its slope. Public access land and rock colours step aside while this is on.'],
  ['climbs', 'Climbs on plans', 'The hardest climbs of a plan, with the shape of the way, on its page and on the maps'],
  ['glow', 'Moving arrows on plans', 'Arrows run along the plan you have open, the way you will walk it, and a light goes from start to finish. Turned off, the arrows stand still.'],
  ['signal', 'Phone signal', 'Stripes where a phone is likely to get a signal and dots where it may, on both maps. Tap a spot to see how far off the nearest is.'],
  ['iceage', 'Ice Age', 'The glaciers and cold tops of about 20,000 years ago, on both maps, with a slider on the 3D map that melts them. Tap the ice to see how deep it was.'],
  ['rock', 'What rock is this?', 'Tap the ground on either map to see what it is made of, how old it is and how it formed'],
  ['rockmap', 'Colour the maps by rock', 'A colour for each kind of rock, on both maps. Public access land and steepness step aside while this is on.'],
  ['photos', 'Photos on the map', 'Small prints where each photo was taken'],
  ['pins', 'Track notes on the map', 'Your signs for slips, windfall, crossings, campsites and the rest'],
  ['huntpins', 'My hunting on the map', 'Your hunts and private spots. Only you can see them. Turn it off before you show someone your map.'],
  ['origins', 'Place name stories', 'A sign on each peak, river and place whose name has a recorded origin'],
  ['badges', 'Badges', 'Challenges to work on, and a patch when you finish one'],
  ['explorers', 'Follow the explorers', 'Early journeys over the ranges, flown on the 3D map with the story as you go. On the Explore tab.'],
  ['araroa', 'Te Araroa', 'How much of the trail from Cape Reinga to Bluff your recorded tramps have covered'],
  ['today', 'Open on Today while tramping', 'On the days of a plan, the site opens with the way to the next hut, the light left and the weather'],
  ['memories', 'Looking back', 'A tramp, photos or a hut from this day in a past year, above the hut list'],
  ['lostbirds', 'Ice Age and lost birds', 'How much ice lay over a hut, and the moa and other lost birds that lived there, on each hut page'],
  ['birds', 'Birds at each hut', 'What you are likely to meet, their calls, and the ones you have heard or seen'],
  ['plants', 'Trees and plants', 'What is likely to grow near each hut, how to tell plants apart, and the ones you have found'],
  ['histories', 'Hut histories', 'Who built each hut, what stood there before and what has happened since'],
  ['footprints', 'Tararua Footprints', 'The Tararua Tramping Club\'s route descriptions, on hut pages and the Plan tab'],
  ['reports', 'Trip reports', 'Links from huts to the Tararua and Wellington tramping clubs\' reports of trips there'],
  ['then', 'Then and now', 'Old photos of huts from the Tararua and Wellington tramping clubs, with yours beside them'],
  ['flyshots', 'Photos in flybys and videos', 'Each photo comes up where you took it'],
  ['music', 'Music in videos', 'Choose a track each time you make a video, or no music'],
  ['stats', 'Flyby numbers', 'Altitude, distance, time and heart rate'],
];

export function setLook(key, value) {
  look[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* storage blocked */ }
  dress();
}
/** Puts the map style and switches back to how they started, and says which switches changed. Old maps stay as they are, because turning them on is a download. */
export function resetLook() {
  const changed = SWITCHES.map(([k]) => k).filter((k) => k !== 'old' && look[k] !== DEFAULTS[k]);
  for (const k of ['map', ...changed]) look[k] = DEFAULTS[k];
  setLook('map', DEFAULTS.map);
  return changed;
}
export function dress() {
  const d = document.documentElement.dataset;
  d.map = low.on && low.dark ? 'dawn' : look.map;
  d.low = low.on ? 'on' : 'off';
  d.dark = low.on && low.dark ? 'on' : 'off';
  for (const [k] of SWITCHES) d[k] = look[k] ? 'on' : 'off';
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const short = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** A plain ring stamp for any hut without its own drawing. */
function ringStamp(hut, { bagged = true, date = '' } = {}) {
  const c = bagged ? '#f2622e' : '#8ba37c', id = `ring-${hut.id.replace(/\W/g, '-')}`;
  const name = hut.name.toUpperCase(), size = Math.min(23, 390 / name.length);
  return `<svg viewBox="0 0 240 240" role="img" aria-label="${esc(hut.name)} stamp"><defs><path id="${id}" d="M34 120a86 86 0 0 1 172 0"/></defs>
    <g fill="none" stroke="${c}"><circle cx="120" cy="120" r="114" stroke-width="5"/><circle cx="120" cy="120" r="105" stroke-width="1.5"/><circle cx="120" cy="120" r="72" stroke-width="1.5"/></g>
    <path d="M120 74 76 112h13v38h62v-38h13z" fill="${bagged ? c : 'none'}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>
    <g fill="${c}" font-family="Barlow Condensed, sans-serif" font-weight="700" text-anchor="middle"><text font-size="${size}" letter-spacing="1"><textPath href="#${id}" startOffset="50%">${esc(name)}</textPath></text>
    <text x="120" y="172" font-size="16">${hut.alt} m</text>${bagged && date ? `<text x="120" y="212" font-size="17">${esc(short(date))}</text>` : ''}</g></svg>`;
}

// The drawn stamps and posters are optional extras: the site works before they arrive.
const extras = import.meta.glob('./look/{stamps,poster}.js');
let drawn = null, poster = null, art = null;
export async function loadArt() {
  const [s, p] = await Promise.all(['./look/stamps.js', './look/poster.js'].map((f) => extras[f]?.().catch(() => null)));
  drawn = s?.stampSvg ?? null;
  art = s;
  poster = p?.posterSvg ? p : null;
}
export const stamp = (hut, opt) => {
  try { if (drawn) return drawn(hut, opt); } catch { /* fall back to the ring */ }
  return ringStamp(hut, opt);
};
export const artwork = () => art;
export const posters = () => poster;

/** Presses a stamp onto the middle of the screen, then clears itself. */
export function press(hut, date) { return onScreen(`<div class="ink">${stamp(hut, { bagged: true, date })}</div>`); }
/** Drops a badge's patch onto the middle of the screen. */
export const award = (patch) => onScreen(`<div class="sewn-on">${patch}</div>`, 2900);
function onScreen(html, ms = 2100) {
  if (!look.press || still()) return false;
  document.getElementById('press')?.remove();
  const el = document.createElement('div');
  el.id = 'press';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = html;
  document.body.append(el);
  setTimeout(() => navigator.vibrate?.(35), 260);
  setTimeout(() => el.remove(), ms);
  return true;
}
