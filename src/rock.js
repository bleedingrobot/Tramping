// What the ground is made of, baked by scripts/bake_rock.py from GNS Science's geological map.
import { MAPS, onMap, regionById } from './geo.js';
import { project, shape, within } from './land.js';

/** The ages of the earth, the youngest first: when each began, in millions of years (International Commission on Stratigraphy). */
const TIMES = [[0.0117, 'Holocene'], [2.58, 'Pleistocene'], [5.333, 'Pliocene'], [23.03, 'Miocene'], [33.9, 'Oligocene'], [56, 'Eocene'], [66, 'Paleocene'], [143.1, 'Cretaceous'], [201.4, 'Jurassic'], [251.9, 'Triassic'], [298.9, 'Permian'], [358.86, 'Carboniferous'], [419.62, 'Devonian'], [443.1, 'Silurian'], [486.85, 'Ordovician'], [538.8, 'Cambrian'], [4600, 'Precambrian']];
/** The period a time falls in. */
export const periodAt = (ma) => TIMES.find(([began]) => ma <= began)?.[1] ?? '';

const tidy = (ma) => (ma >= 10 ? Math.round(ma) : ma >= 1 ? +ma.toFixed(1) : +ma.toPrecision(2));
const thousands = (ma) => Math.max(1, +(ma * 1000).toPrecision(2)).toLocaleString('en-NZ');
/** An age in words. The numbers are the youngest and oldest it could be, in millions of years. */
export function ageWords(min, max) {
  if (!max) return '';
  if (max < 1) return min < 0.001 ? `less than ${thousands(max)},000 years old` : thousands(min) === thousands(max) ? `about ${thousands(max)},000 years old` : `between ${thousands(min)},000 and ${thousands(max)},000 years old`;
  if (min < 0.001) return `less than ${tidy(max)} million years old`;
  if (min < 1) return `between ${thousands(min)},000 and ${tidy(max)} million years old`;
  return tidy(min) === tidy(max) ? `about ${tidy(max)} million years old` : `between ${tidy(min)} and ${tidy(max)} million years old`;
}

/** Unpacks an area's file. */
export function readRock(id, { words, rocks }) {
  const { x0, y0, w, h } = regionById(id);
  return {
    id, edge: [x0, y0, x0 + w, y0 + h],
    rocks: rocks.map(([main, others, unit, age, about, terrane, group, origin, min, max, polygons]) => ({
      main: words[main], others: words[others], unit: words[unit], age: words[age], about: words[about].replaceAll('|', ','), terrane: words[terrane], group: words[group], origin: words[origin], min, max,
      polygons: polygons.map((p) => {
        const rings = p.map((r) => shape(r, 1e4)), a = rings[0], box = [Infinity, Infinity, -Infinity, -Infinity];
        for (let i = 0; i < a.length; i += 2) { box[0] = Math.min(box[0], a[i]); box[1] = Math.min(box[1], a[i + 1]); box[2] = Math.max(box[2], a[i]); box[3] = Math.max(box[3], a[i + 1]); }
        return { rings, box };
      }),
    })),
  };
}
const got = new Map();
/** An area's rock. Throws if it is not on this device and there is no reception. */
export function loadRock(id) {
  if (!got.has(id)) {
    const job = fetch(`${import.meta.env?.BASE_URL ?? '/'}rock/${id}.json`).then((r) => { if (!r.ok) throw new Error('The rock map did not load'); return r.json(); }).then((d) => readRock(id, d));
    got.set(id, job);
    job.catch(() => got.delete(id));
  }
  return got.get(id);
}
/** The map to look a place up on: the one in view if it takes the place in, or else any that does. */
export const mapFor = (lat, lon, here) => (here && onMap(here, lat, lon) ? here : MAPS.find((r) => onMap(r.id, lat, lon))?.id ?? null);
/** The rock at a place, or null where the map has none, as under the sea. */
export function rockAt({ rocks }, lat, lon) {
  const [x, y] = project(lat, lon);
  return rocks.find((r) => r.polygons.some((p) => x >= p.box[0] && x <= p.box[2] && y >= p.box[1] && y <= p.box[3] && within(p, x, y))) ?? null;
}
/** The rock at a hut. The map's shores and glaciers are a little out, so one that lands in the water takes the nearest rock within 300 m. */
export function rockBy(map, { lat, lon }) {
  for (const m of [0, 100, 200, 300]) for (let a = 0; a < (m ? 8 : 1); a++) {
    const r = rockAt(map, lat + Math.sin(a * Math.PI / 4) * m / 111320, lon + Math.cos(a * Math.PI / 4) * m / 111320 / Math.cos(lat * Math.PI / 180));
    if (r) return r;
  }
  return null;
}

// ---- In plain words --------------------------------------------------------
/** [key, name, colour, what it is, how it formed, what to look for] */
const TELL = [
  ['greywacke', 'Greywacke', '#7d8a94', 'Hard grey sandstone, often banded with dark mudstone called argillite. Most of the main ranges are made of it.', 'Sand and mud poured into deep sea beside the old continent of Gondwana. It was buried and squeezed until it was hard, then crumpled and pushed up into mountains.', 'Grey blocks laced with thin white veins of quartz. It is full of cracks and breaks up easily, which is where the scree and river stones come from.'],
  ['argillite', 'Argillite', '#59656f', 'Old mudstone, baked and squeezed until it is hard and dark.', 'Fine mud settled on the floor of a deep sea, then was buried and hardened. It often lies in bands between layers of greywacke.', 'Dark grey, sometimes red or green, breaking into small sharp splinters. It can be slippery and loose underfoot.'],
  ['semischist', 'Semischist', '#7f8fa8', 'Greywacke part of the way to becoming schist.', 'Sandstone and mudstone were buried deep enough for heat and pressure to flatten the grains, but not for them to change completely.', 'Grey rock that splits into slabs, with a faint sheen on the flat faces.'],
  ['schist', 'Schist', '#8f9fc4', 'Shiny layered rock that splits into sheets.', 'Mostly sandstone and mudstone, buried many kilometres down. Heat and pressure made new minerals grow in thin layers, and the mountains later lifted them back up.', 'A glitter of mica, wavy bands and lumps of white quartz. Wet slabs are slippery.'],
  ['gneiss', 'Gneiss', '#a893b8', 'Hard, coarse rock with light and dark bands.', 'Older rock was heated so far down in the crust that its minerals sorted themselves into bands, not far off melting.', 'Stripes of pale and dark crystals. It makes smooth, steep walls such as those in Fiordland.'],
  ['mylonite', 'Mylonite', '#74698f', 'Rock ground fine and drawn out in a great fault.', 'Deep down, where rock is hot enough to bend, a fault such as the Alpine Fault smeared it out as its two sides slid past each other.', 'Dark, fine, streaky layers, sometimes with small eye-shaped crystals.'],
  ['hornfels', 'Hornfels', '#6c7280', 'Rock baked hard by magma.', 'Hot magma pushed in nearby, and its heat turned the rock around it into something tougher.', 'Dark, fine and very hard. It breaks with sharp edges.'],
  ['marble', 'Marble', '#9fd0d6', 'Limestone changed by heat and pressure.', 'Shells and lime mud built up on a sea floor, turned into limestone, and were then heated deep underground until they became crystals.', 'White to grey and slightly sugary, with water-worn grooves. Water dissolves it, so watch for sinkholes and shafts.'],
  ['quartzite', 'Quartzite', '#e3d8b8', 'Sandstone made of almost nothing but quartz, welded solid.', 'Clean quartz sand was buried and heated until the grains grew into each other.', 'Pale, very hard and glassy on a fresh break. It wears away slowly, so it often stands up as ridges.'],
  ['amphibolite', 'Amphibolite', '#5f7f6a', 'Dark, heavy rock full of black crystals.', 'Basalt or a rock like it was buried and heated until new dark minerals grew.', 'Nearly black, with needle-shaped crystals that catch the light.'],
  ['ultramafic', 'Ultramafic rock', '#5d8a3c', 'Rock from the mantle, the layer beneath the earth\'s crust.', 'It was carried up from below the sea floor and caught between moving plates. Water has turned some of it into green serpentinite.', 'Rusty orange outside and dark green inside. Few plants can stand the metals in its soil, so the ground above it can be oddly bare.'],
  ['gabbro', 'Gabbro and diorite', '#5e6d64', 'Dark, coarse-grained rock.', 'Magma cooled slowly deep underground, giving its crystals time to grow.', 'Speckled black and white or dark grey, with crystals you can see.'],
  ['granite', 'Granite and its relatives', '#e39a98', 'Pale, hard, speckled rock.', 'Magma cooled slowly several kilometres down. The rock that was above it has since worn away.', 'Glassy quartz, white or pink feldspar and dark specks. It weathers into rounded boulders and coarse golden or white sand.'],
  ['basalt', 'Basalt', '#6b4b52', 'Dark, heavy lava.', 'Runny lava poured out of a volcano or onto the sea floor, and cooled quickly.', 'Black or dark grey and fine-grained, often with small gas bubbles.'],
  ['andesite', 'Andesite', '#b0604c', 'Grey lava, and the broken rock that comes with it. It builds steep cones such as Taranaki and Ruapehu.', 'One plate slid beneath another and set off melting. The magma came up through volcanoes as sticky lava, ash and flows of rubble.', 'Grey or reddish, dotted with white and black crystals. Loose scoria and boulders are common on the steep parts.'],
  ['rhyolite', 'Rhyolite, dacite and trachyte', '#e0a07a', 'Pale, sticky lava.', 'Magma rich in silica was too stiff to flow far, so it piled up in domes near its vent.', 'Pale grey or pink, often with fine flow stripes. Some of it cooled to black glass, called obsidian.'],
  ['ignimbrite', 'Ignimbrite', '#f0c08a', 'Volcanic ash and pumice, set into rock.', 'A huge eruption sent hot clouds of ash and gas racing over the land. What settled was sometimes hot enough to weld itself together.', 'Pale rock with flattened bits of pumice. Thick sheets make tall cliffs with upright cracks.'],
  ['ash', 'Volcanic ash and rubble', '#d88f6a', 'What volcanoes threw out: ash, pumice, scoria and broken lava.', 'Eruptions dropped it from the air, or it ran downhill as mudflows of water and rubble, called lahars.', 'Layers of soft ash or light pumice, or lumps of lava of every size set in finer stuff.'],
  ['avalanche', 'Rubble from a collapsed volcano', '#c07a5e', 'What was left when the side of a volcano fell away.', 'Part of the cone gave way and raced out over the lowlands as an avalanche of broken lava. Taranaki has done this many times.', 'Lumpy ground with many small round hills. Each can be one great block from the old cone.'],
  ['limestone', 'Limestone', '#8cc6e0', 'Rock made of shells and other sea life.', 'Shells, corals and tiny skeletons piled up in a shallow sea with little sand or mud in it.', 'Pale, sometimes in thin slabs, and you may find shells in it. Rain dissolves it into caves, arches and sinkholes, so watch your feet off the track.'],
  ['conglomerate', 'Conglomerate and breccia', '#c79a5b', 'Stones cemented together.', 'Rivers, steep shores or landslides dumped gravel, which was buried until it set. Rounded stones make conglomerate, and sharp ones make breccia.', 'It looks like old concrete with pebbles in it. Stones can pull out in your hand.'],
  ['mudstone', 'Mudstone and siltstone', '#a7b48a', 'Soft rock made of mud and silt. Many people call it papa.', 'Fine mud settled in quiet water, mostly on the sea floor, and has since been lifted above the waves.', 'Blue-grey and crumbly, often with shells in it. It turns slick when wet and slips easily.'],
  ['sandstone', 'Sandstone', '#dcc277', 'Sand pressed and cemented into rock.', 'Sand settled in a shallow sea, on a beach or in a river, and was slowly buried.', 'Brown to grey and gritty to touch, often in layers, and sometimes with shells.'],
  ['coal', 'Coal measures', '#4a4640', 'Layers of sandstone and mudstone with coal in them.', 'Swamp forests were buried under sand and mud before they could rot, and were pressed into coal.', 'Black seams between pale sandstone, and streams stained the colour of tea.'],
  ['chert', 'Chert', '#b5523b', 'Very hard, glassy rock.', 'The tiny glass-like skeletons of sea creatures settled on the deep sea floor and set solid.', 'Red, green or grey, in thin bands, breaking with sharp edges.'],
  ['melange', 'Mélange', '#7a7568', 'A jumble of different rocks in crushed mudstone.', 'Where two plates ground together, blocks of sandstone, basalt and chert were broken up and mixed into mud.', 'Hard lumps sticking out of soft, sheared ground. It slips easily.'],
  ['till', 'Glacial till', '#c9c0ae', 'Rubble left by a glacier.', 'Ice carried rock down its valley and dropped it where it melted.', 'Boulders, stones and fine clay all mixed up, often in a long ridge called a moraine.'],
  ['gravel', 'Gravel', '#e8cf5f', 'Loose stones laid down by rivers.', 'Rivers and floods carried broken rock out of the hills and dropped it on the flats and fans.', 'Rounded stones. They come from the hills upstream, so a riverbed is a good place to see what the tops are made of.'],
  ['sand', 'Sand', '#fbf0d0', 'Loose sand, mostly dunes and beaches.', 'Wind, waves or rivers sorted the finer grains and left them here.', 'Soft, pale ground that drains fast. Dark sand holds iron from volcanoes.'],
  ['mud', 'Mud, silt and peat', '#c5cfa5', 'Soft, wet ground.', 'Fine mud settled in lakes, swamps and estuaries, with half-rotted plants where it is peaty.', 'Flat and boggy, so expect wet boots.'],
  ['loess', 'Loess', '#ead9a8', 'Fine dust blown here by the wind.', 'In the ice ages the wind picked up powder that glaciers had ground, and spread it over the land.', 'Smooth yellow-brown soil in steep banks. It turns to mud quickly.'],
  ['scree', 'Scree and slope rubble', '#d3b48c', 'Loose rock that has come down from the slopes above.', 'Frost, rain and gravity broke rock off the hillside, and it gathered lower down.', 'Sharp, broken stones that shift underfoot. The rock itself is whatever the slope above is made of.'],
  ['landslide', 'Landslide', '#b98f6d', 'Ground that has slipped from the slope above.', 'Part of a hillside gave way, in an earthquake, in heavy rain, or slowly over many years.', 'Lumpy ground, broken rock and leaning trees.'],
  ['fill', 'Made ground', '#b9b3ad', 'Ground that people have built up.', 'Rock and soil were brought here for buildings, roads, harbours or mines.', 'Flat ground beside something built.'],
];
/** The kinds of rock, by key. */
export const KINDS = Object.fromEntries(TELL.map(([key, name, color, say, made, look]) => [key, { key, name, color, say, made, look }]));
// The first that fits a rock's main name is what it is called here.
const NAMES = [
  [/hornfels/, 'hornfels'], [/mylonite|phyllonite|cataclasite/, 'mylonite'], [/semischist/, 'semischist'], [/schist/, 'schist'], [/gneiss|migmatite|granulite/, 'gneiss'], [/marble|calc-silicate/, 'marble'], [/quartzite/, 'quartzite'], [/amphibolite/, 'amphibolite'],
  [/peridotite|dunite|serpentin|harzburgite|pyroxenite|hornblendite|ultramafic/, 'ultramafic'], [/granodiorite|granit|tonalite|trondhjemite|monzonite|monzogranite|syenite|porphyry/, 'granite'], [/gabbro|diorite|norite|dolerite|anorthosite|lamprophyre/, 'gabbro'],
  [/ignimbrite/, 'ignimbrite'], [/tuff|tephra|pumice|scoria|volcanic breccia|pyroclastic|agglomerate/, 'ash'], [/andesite/, 'andesite'], [/basalt|hawaiite|nephelinite|spilite|metavolcanic/, 'basalt'], [/rhyolite|dacite|trachyte|phonolite|keratophyre/, 'rhyolite'],
  [/limestone|coquina|shell beds|biosparite|micrite|travertine/, 'limestone'], [/chert/, 'chert'], [/melange|broken formation/, 'melange'], [/till/, 'till'], [/coal|lignite/, 'coal'],
  [/greywacke|metasandstone|metasediment/, 'greywacke'], [/argillite|metamudstone/, 'argillite'], [/conglomerate|breccia/, 'conglomerate'], [/sandstone|greensand|turbidite/, 'sandstone'], [/mudstone|siltstone|claystone|shale/, 'mudstone'],
  [/loess/, 'loess'], [/gravel|boulders/, 'gravel'], [/sand/, 'sand'], [/mud|silt|clay|peat|diatomite|sinter/, 'mud'], [/fill/, 'fill'],
];
const LOOSE = /^(gravel|boulders|breccia|sand|silt|mud|till|unknown|none|clay|)$/;
// How loose ground got there says more than the size of its stones.
const ORIGINS = [[/^landslide$/, 'landslide'], [/human-made/, 'fill'], [/lahar/, 'ash'], [/glacier/, 'till'], [/hill slope/, 'scree']];
/** What this site calls a rock, or null if it has no words for it. */
export function kindOf(r) {
  const named = (text) => NAMES.find(([like]) => like.test(text))?.[1], put = LOOSE.test(r.main) && ORIGINS.find(([like]) => like.test(r.origin))?.[1];
  const key = /debris avalanche/i.test(r.unit) ? 'avalanche' : /Volcanic Centre/.test(r.terrane) && LOOSE.test(r.main) && !/river|lake/.test(r.origin) ? 'ash' : put || (named(r.main) ?? named(r.group));
  // Sandstone and mudstone as old as New Zealand's basement have been hardened, but for those of the Murihiku Terrane in Southland and Waikato.
  if (/^Basement/.test(r.origin) && !/Murihiku/.test(r.terrane)) return KINDS[{ sandstone: 'greywacke', mudstone: 'argillite' }[key] ?? key] ?? null;
  return KINDS[key] ?? null;
}
const NONE = { main: '', unit: '', group: '', origin: '', terrane: '' };
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
const titleOf = (r) => kindOf(r)?.name ?? (cap(r.main) || 'Unnamed rock');
const colorOf = (r) => kindOf(r)?.color ?? '#b0aca4';

/** How much of an area is each kind, the most first: [{ kind, share }]. */
export function shares({ rocks }) {
  const sum = new Map();
  let all = 0;
  for (const r of rocks) {
    const kind = kindOf(r);
    let size = 0;
    for (const { rings } of r.polygons) rings.forEach((a, n) => { let s = 0; for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) s += a[j] * a[i + 1] - a[i] * a[j + 1]; size += (n ? -1 : 1) * Math.abs(s) / 2; });
    if (!kind) continue;
    all += size; sum.set(kind, (sum.get(kind) ?? 0) + size);
  }
  return [...sum].map(([kind, size]) => ({ kind, share: size / all })).sort((a, b) => b.share - a.share);
}

/** Paints the rock onto a canvas, taking the same settings as paintLand in land.js. */
export function paintRock(ctx, maps, { x, y, scale, dot = 1, wash = 0.5 }) {
  const { width: w, height: h } = ctx.canvas, view = [x, y, x + w / scale, y + h / scale];
  const whole = maps.find(({ edge }) => edge[0] <= x + 0.01 && edge[1] <= y + 0.01 && edge[2] >= view[2] - 0.6 && edge[3] >= view[3] - 0.6);
  let any = false;
  ctx.lineJoin = 'round';
  for (const { rocks } of whole ? [whole] : maps) for (const r of rocks) {
    ctx.beginPath();
    let some = false;
    for (const { rings, box } of r.polygons) {
      if (box[0] > view[2] || box[2] < view[0] || box[1] > view[3] || box[3] < view[1]) continue;
      some = true;
      for (const a of rings) { for (let i = 0; i < a.length; i += 2) ctx[i ? 'lineTo' : 'moveTo']((a[i] - x) * scale, (a[i + 1] - y) * scale); ctx.closePath(); }
    }
    if (!some) continue;
    any = true;
    ctx.fillStyle = ctx.strokeStyle = colorOf(r);
    ctx.lineWidth = dot; // closes the hairlines between neighbours
    ctx.fill('evenodd'); ctx.stroke();
  }
  if (!any) return false;
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = `rgba(0,0,0,${wash})`;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  return true;
}

// ---- The pop-up and the pages ----------------------------------------------
const CREDIT = 'Rock: <a href="https://doi.org/10.21420/5XTJ-5718" target="_blank" rel="noopener">GNS Science, Geological Map of New Zealand 1:250 000 (4th edition, 2023)</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, simplified for this site. The descriptions are this site\'s own.';
/** A strip of time from today back to 550 million years, with the rock's age on it. Each step is ten times the one before. */
export function timeStrip(min, max) {
  const at = (ma) => 12 + 296 * Math.min(1, Math.max(0, (Math.log10(Math.max(ma, 0.01)) + 2) / (Math.log10(550) + 2)));
  const a = at(min), b = Math.max(at(max), a + 6), marks = [[0.02, 'Last ice age'], [5, 'Alps rise'], [66, 'Dinosaurs end']];
  return `<svg class="rocktime" viewBox="0 0 320 74" role="img" aria-label="${ageWords(min, max)}"><rect class="all" x="12" y="30" width="296" height="12" rx="6"/><rect class="this" x="${a.toFixed(1)}" y="26" width="${(b - a).toFixed(1)}" height="20" rx="5"/>
    ${marks.map(([ma, t], i) => `<path d="M${at(ma).toFixed(1)} 18v28"/><text x="${at(ma).toFixed(1)}" y="13" text-anchor="${['start', 'middle', 'start'][i]}">${t}</text>`).join('')}
    ${[[0.01, '10,000 years', 'start'], [1, '1 million', 'middle'], [100, '100 million', 'middle']].map(([ma, t, how]) => `<text x="${at(ma).toFixed(1)}" y="64" text-anchor="${how}">${t}</text>`).join('')}</svg>`;
}
const chip = (color) => `<i class="lot" style="--c:${color}"></i>`;
/** The period, in GNS's words. Theirs for the last ice ages are numbered stages that few people know, so those are named here. */
const from = (r) => { if (r.age && !/Isotope/.test(r.age)) return r.age; const a = periodAt(r.max), b = periodAt(r.min || 0.001); return !r.max || !a ? '' : a === b ? a : `${a} to ${b}`; };

export function createRock({ esc, ui, look, huts, areaName, here, go, redraw, goTo, show }) {
  const maps = new Map(); // area -> its rock, or null if it did not load
  async function need(id) {
    if (maps.get(id)) return maps.get(id);
    const r = await loadRock(id).catch(() => null), news = !maps.has(id) || !!r;
    maps.set(id, r);
    if (news && look.rockmap && r) draw();
    if (news && (ui.open?.rocks || ui.open?.rock || ui.open?.hut)) redraw();
    return r;
  }
  const loaded = () => [...maps.values()].filter(Boolean);
  const draw = () => show('setLand', look.rockmap ? loaded() : [], paintRock);
  let last = null; // what the pop-up is about
  /** What the pop-up says about a place, once its area has loaded. */
  async function spot(lat, lon) {
    const id = mapFor(lat, lon, here());
    if (!id) return '';
    const map = await need(id);
    if (!map) return '<b>Rock map not here yet</b><p>It is not saved for this area, and there is no reception.</p>';
    const r = rockAt(map, lat, lon);
    if (!r) return '<b>No rock mapped here</b><p>This is a lake, the sea, or ice that hides what is under it.</p>';
    last = { r, lat, lon, id };
    const kind = kindOf(r);
    return `<b>${chip(colorOf(r))}${esc(titleOf(r))}</b><small>${esc(cap(ageWords(r.min, r.max)))}</small>${kind ? `<p>${kind.say}</p>` : ''}<button class="rockmore" data-rockmore>How it formed</button>`;
  }
  const more = () => { if (last) go({ rock: last, from: ui.open }); };
  const switches = () => `<button class="switch" role="switch" aria-checked="${look.rockmap}" data-switch="rockmap"><span>Colour the maps by rock<small>Public access land steps aside while this is on</small></span><i></i></button>`;
  const rough = '<p><small>The map is drawn at 1:250,000 and simplified a little, so an edge can be a few hundred metres out, and small patches are missing. The stone at your feet may differ.</small></p>';
  function about(kind) {
    return `<p>${kind.say}</p>${kind.made ? `<h3>How it formed</h3><p>${kind.made}</p>` : ''}${kind.look ? `<h3>What to look for</h3><p>${kind.look}</p>` : ''}`;
  }
  const hutsOn = (id, kind) => (maps.get(id) ? huts.filter((h) => h.region === id && kindOf(rockBy(maps.get(id), h) ?? NONE) === kind) : []);
  function hutList(id, kind) {
    const on = hutsOn(id, kind);
    return on.length ? `<h3>Huts on it in ${esc(areaName(id))}</h3><div class="mine">${on.slice(0, 12).map((h) => `<button data-hut="${h.id}">${esc(h.name)}</button>`).join('')}</div>${on.length > 12 ? `<p><small>And ${on.length - 12} more.</small></p>` : ''}` : '';
  }
  /** The page about the rock at a place. */
  function view({ r, lat, lon, id, hut }) {
    const kind = kindOf(r), facts = [['Name', r.unit.replace(/^OIS\S+ (\([^)]*\) )?/, '')], ['Main rock', LOOSE.test(r.main) && !/[a-z]/.test(r.main.replace(/unknown|none/, '')) ? '' : r.main], ['Also here', r.others], ['Belongs to', r.terrane]].filter(([, v]) => v);
    return `<button class="back" data-back>Back</button><h2>${esc(titleOf(r))}</h2><p class="rockage">${hut ? `Under ${esc(hut)}. ` : ''}${esc(cap(ageWords(r.min, r.max)))}${from(r) ? `, ${esc(from(r))}` : ''}</p>
      ${r.max ? timeStrip(r.min, r.max) : ''}${kind ? about(kind) : ''}
      <h3>On the geological map</h3><dl class="rockfacts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(cap(v))}</dd></div>`).join('')}</dl>${r.about ? `<p>${esc(cap(r.about))}</p>` : ''}
      <button class="alt" data-rockat>Show it on the map</button>${kind ? hutList(id, kind) : ''}
      <button class="alt" data-rocks>All the rock in ${esc(areaName(id))}</button>${rough}<p><small>${lat.toFixed(5)}, ${lon.toFixed(5)}. ${CREDIT}</small></p>`;
  }
  /** The page about an area's rock, or one kind of it. */
  function listView({ kind } = {}) {
    const id = here(), map = maps.get(id);
    if (kind) return `<button class="back" data-rocks>All rocks</button><h2>${KINDS[kind].name}</h2>${about(KINDS[kind])}${hutList(id, KINDS[kind])}<p><small>${CREDIT}</small></p>`;
    const head = `<button class="back" data-back>Done</button><h2>Rocks of ${esc(areaName(id))}</h2>`;
    if (map === undefined) { need(id); return `${head}<p role="status">Loading the rock map…</p>`; }
    if (!map) return `${head}<p>The rock map of this area is not saved on this device, and there is no reception.</p><button class="alt" data-rocks>Try again</button>`;
    const pct = (s) => (s < 0.01 ? 'Less than 1%' : `${Math.round(s * 100)}%`), all = shares(map);
    return `${head}<p>${look.rock ? 'Tap the ground on either map to see what it is made of.' : 'Turn on What rock is this? in Settings to tap the maps.'}</p>${switches()}
      <div class="rockbar" aria-hidden="true">${all.map(({ kind: k, share }) => `<i style="flex:${share.toFixed(4)};background:${k.color}"></i>`).join('')}</div>
      <ul class="landkey rockkey">${all.map(({ kind: k, share }) => `<li><button data-rockkind="${k.key}">${chip(k.color)}<span><b>${k.name}</b><small>${pct(share)} of the land here</small></span></button></li>`).join('')}</ul>
      ${rough}<p><small>${CREDIT} It works without reception in the areas you keep.</small></p>`;
  }
  /** For a hut's page. */
  function atHut(h) {
    if (!look.rock) return '';
    if (!maps.has(h.region)) need(h.region);
    const map = maps.get(h.region), r = map && rockBy(map, h);
    return r ? `<h3>The rock here</h3><ul class="landkey rockkey"><li><button data-rockhut="${h.id}">${chip(colorOf(r))}<span><b>${esc(titleOf(r))}</b><small>${esc(cap(ageWords(r.min, r.max)))}</small></span></button></li></ul>` : '';
  }
  const button = () => (look.rock ? '<button class="lines" data-rocks><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M2 7q8-5 15 0t15 0 14-1M2 13q8-5 15 0t15 0 14-1M2 19q8-5 15 0t15 0 14-1"/></svg><span>Rocks underfoot</span></button>' : '');
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if ('rocks' in d) { if (maps.get(here()) === null) maps.delete(here()); go({ rocks: true }); }
    else if (d.rockkind) go({ rocks: true, kind: d.rockkind });
    else if (d.rockhut) { const h = huts.find((x) => x.id === d.rockhut); go({ rock: { r: rockBy(maps.get(h.region), h), lat: h.lat, lon: h.lon, id: h.region, hut: h.name }, from: ui.open }); }
    else if ('rockat' in d) { const { lat, lon, id } = ui.open.rock; Promise.resolve(goTo(id, lat, lon)).then(() => show('focus', lat, lon)); }
    else return false;
    return true;
  }
  return { spot, more, view, listView, atHut, button, press, need, draw };
}
