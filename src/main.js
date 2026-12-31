import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/fondamento/latin-400.css';
import '@fontsource/fondamento/latin-ext-400.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-ext-600.css';
import '@fontsource/barlow-condensed/latin-ext-700.css';
import './style.css';
import './share.css';
import { low, setLow, watchBattery } from './low.js';
import { look, resetLook, setLook, dress, loadArt, stamp, posters, artwork, press, award } from './look.js';
import huts from './data/huts.json';
import roadends from './data/roadends.json';
import hutAccess from './data/hut-access.json';
import { MAPS as SHEETS, REGIONS, distance, isGap, middleOf, nearestArea, nextArea, onMap, crosses, regionById, regionOf, roomIn, sheetOf } from './geo.js';
import { oldPacks } from './old.js';
import { HOME, allMaps, everyMap, isKept, keepAreas, keepEveryOld, keepOld, keepsAll, keepsEveryOld, keptAreas, keptMaps, keptSheets, oldMaps, packsOf } from './areas.js';
import { loadRange } from './range.js';
import { areaAt, areasView } from './country.js';
import { heightIn, loadHeights } from './heights.js';
import { settingsView } from './settings.js';
import { drawSkyline } from './look/skyline.js';
import { ART, mendPaintings, moodOf, paintingOf, setMood } from './look/moods.js';
import { sunAt } from './look/sun.js';
import { clipSecs, createFilm } from './look/film.js';
import { choosePhotos, startWith } from './look/pick.js';
import { CARD, flightOver, lastStop, NIGHT, stopWords } from './planfly.js';
import { along, beside, flySecs, HOLD, timetable } from './look/shots.js';
import { createAround } from './look/around.js';
import { createNightSky } from './look/nighthut.js';
import { createSkyBar } from './look/skybar.js';
import { holdForNames } from './look/tips.js';
import { createSaver } from './look/saver.js';
import { drawPrint, printPng } from './look/lineprint.js';
import { yearsOf, tally, cardsFor, drawCard, cardPng } from './look/year.js';
import { readRecording, isIn, joinDays, thin } from './tracks.js';
import { measure, legsOf, hutVisits, findPlace, legKey, planTotals, planHuts, hutsPassed, hutLine } from './analyse.js';
import { account, startSync, syncNow, syncSoon, holdSync, unsent, signIn, signOut, callGarmin, callWatch, asMe } from './sync.js';
import { createGarmin } from './garmin.js';
import { createWatch } from './watch.js';
import { fitCourse } from './fit.js';
import { suggestTrips } from './suggest.js';
import { createFinish } from './finish.js';
import { createWhere } from './where.js';
import { createCareful } from './careful.js';
import { timeEnds, timedBy, useTimes } from './guidetimes.js';
import { buildNetwork, findWay, joinCamps, joinRoutes, routeEnds, isFormed, isUnofficial, kindName, roadPlaces, walkHours, tellTrack, turned } from './network.js';
import { newKm, percent, walkedOf, warm } from './walked.js';
import { state, load, save, begin, backup, restore, newId, listen, CONDITIONS } from './store.js';
import { createRoadends, carNote, endRow, SIGN } from './roadends.js';
import { TENT, camps, campsOn, createCamps } from './camps.js';
import { createAlbum, photoDay } from './album.js';
import { createBack } from './back.js';
import { createToday } from './today.js';
import { duskNote } from './dusk.js';
import { CLOSE, daysOf, inOrder, join, joinable, split, trips } from './join.js';
import { sameTrip, visitsTo } from './visits.js';
import { badges, closest, earned, FAMILIES, fresh } from './badges.js';
import { patchSvg } from './look/patches.js';
import { createAlerts } from './alerts.js';
import { createResearch } from './research.js';
import { hutHistory } from './histories.js';
import { createFootprints } from './footprints.js';
import { tripReports } from './trip-reports.js';
import { createBirds } from './birds.js';
import { createPlants } from './plants.js';
import { createPins, pinsAlong } from './pins.js';
import { createOwnEnds, fillPlaces, trackNotes } from './ownends.js';
import { createNames } from './names.js';
import { createFalls } from './falls.js';
import { createWaters } from './waters.js';
import { createTides } from './tides.js';
import { createAraroa } from './araroa.js';
import { createLost } from './lost.js';
import { createKorero } from './korero.js';
import { createExplorers, flightOf, stopAt, waitFor } from './explorers.js';
import { createWrecks } from './wrecks.js';
import { createStrange } from './strange.js';
import { createDips } from './dips.js';
import { createBridges } from './bridges.js';
import { createCaves } from './caves.js';
import { createRelics } from './relics.js';
import { createTrees } from './trees.js';
import { createMystery } from './mystery.js';
import { createTrout } from './trout.js';
import { createCoast } from './coast.js';
import { createThen } from './then.js';
import { createWalks, kindOfWalk } from './walks.js';
import { middleOfTrack, placeAt, placeWords } from './whereabouts.js';
import { createPlacer } from './placer.js';
import { createPicker, isBlank } from './picker.js';
import { createTrail } from './trail.js';
import { createGuided } from './guided.js';
import { pointed } from './routes.js';
import { createRock } from './rock.js';
import { createIce } from './ice.js';
import { createLand, landAt, loadLand, stretches } from './land.js';
import { createHunt, huntAt, loadHunt, paintHunt } from './hunt.js';
import { createSignal, loadSignal } from './signal.js';
import { createSteep, paintSteep } from './steep.js';
import { badge, createCheck } from './check.js';
import { DAYS_AHEAD } from './weather.js';
import { createForecast } from './forecast.js';
import { createReady } from './ready.js';
import { createSos } from './sos.js';
import { createMenus } from './menu.js';
import { createTour, isNew } from './tour.js';
import { nearestHut } from './near.js';
import { trackUnder, trampsAt } from './tap.js';
import { createMapKey, markGuides } from './mapkey.js';
import { pieces, plansAt, soonestFirst, toCome, WALKING, picked, notDone, unfinished } from './planned.js';
import { createTrackPage } from './trackpage.js';
import { aheadTimes, isFresh } from './ahead.js';
import { countFiles, dropFiles, nudgeFiles, saveFiles, savingFiles, stopFiles } from './offline.js';
import { fullPicture, notHere, thumbUrl, waiting } from './photos.js';
import { createGps } from './gps.js';
import { courseOf, gpxText } from './gpx.js';
import { sheetText, startGear, wayMap } from './sheet.js';
import { createWiden } from './widen.js';
import { addUp, inOneLine, totalWords } from './totals.js';
import { createFood } from './food.js';
import { createTell, gmailLink, letter, mailLink } from './tell.js';
import { homeHtml, moveStart, nzTime, stageOf, tellTime, tripEnds, usualTimes } from './home.js';
import { inStory, mapOf, storyHtml, storyOf } from './story.js';
import { addressOf, createShare, markOf } from './share.js';
import { createGive } from './give.js';
import { createNotify } from './notify.js';
import { bookPages, drawPages, storyPages } from './yearbook.js';
import { dropSeen, seenSize } from './seen.js';
import { drawWay } from './waymap.js';
import { createPaper } from './papermap.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const HUT = (v) => `<svg viewBox="0 0 24 24" class="${v ? 'v' : ''}" aria-hidden="true"><path class="g" d="M12 3 2 11h3v9h14v-9h3z"/></svg>`;
const PLAY = '<svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>';
const metres = (n) => `${Math.round(n).toLocaleString('en-NZ')} m`;
const hrs = (h) => { const m = Math.round(h * 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const when = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const isoDay = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' }).format(date);
const addDays = (d, n) => { const x = new Date(`${d}T12:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const CLOSED_AT = '24 December 2026'; // when scripts/hut_facts.py last read DOC's list
const places = [...huts, ...roadends];
const networks = {}; // range id -> network
const hutIds = new Set(huts.map((h) => h.id));
const isBagged = (id) => !!state.visits[id];
/** Closed on DOC's list, or by one of its alerts since. No trip is suggested to these. */
const isShut = (h) => !!h.closed || alerts.shut(h);
// `gap` is the map sheet in view where there is no hut area, and `region` is then the nearest one.
// `moved` is the area the map has gone on into while a page that belongs to `region` is still open.
const ui = { region: 'tararua', gap: null, moved: null, tab: 'huts', open: null, filter: 'all', find: '', finding: false, msg: '' };
try { const r = localStorage.getItem('region'); if (REGIONS.some((x) => x.id === r)) ui.region = r; } catch { /* storage blocked */ }

let mapIsUp;
const mapUp = new Promise((ok) => { mapIsUp = ok; setTimeout(ok, 25000); }); // the first look at the map, which saving things for later mustn't slow down
let map = null, topo = null, packs = null; // the 3D map, the topo map, and the topo tiles
/** Tells both maps. Sending them to a hut or a track stops them following this device. */
const show = (what, ...args) => { if (what === 'focus' || what === 'frame') gps.loose(); map?.[what](...args); topo?.[what](...args); };
const inRegion = (id = ui.region) => huts.filter((h) => h.region === id);
const areaName = (id) => regionById(id).name;
/** What the 3D map is showing. */
const hereId = () => ui.moved ?? ui.gap ?? ui.region;
// ---- Where the map is, away from the huts ----------------------------------
let placeNames = null; // the register's towns, lakes and coast, once they have loaded
/** The middle of the map in view, as { lat, lon, wide }, where wide is the metres of land in sight. */
const inSight = () => (flat() ? topo?.inSight() : map?.middle()) ?? { ...middleOf(regionById(hereId())), wide: Infinity };
/** What to call the place in view on a map sheet, or null in a hut area, or until the map has got there. */
function placeHere() {
  const id = hereId();
  if (!isGap(id)) return null;
  const page = ui.open?.walk?.lines.flat() ?? (ui.open?.path && trackPage.points(ui.open.path).flat()) ?? ui.open?.tramp?.points, me = gps.follow && gps.here;
  if (page) return placeAt(placeNames, ...Object.values(middleOfTrack(page)));
  const c = me ? { ...me, wide: Math.min(inSight().wide, 20000) } : inSight();
  return roomIn(regionById(id), c) > -15000 ? placeAt(placeNames, c.lat, c.lon, c.wide) : null;
}
const nameOfTramp = (t) => { const c = middleOfTrack(t.points); return placeWords(placeAt(placeNames, c.lat, c.lon)); };
function drawTitle(at, country) {
  const none = !country && isGap(at), here = none ? placeHere() : null, name = country ? 'New Zealand' : here?.name ?? areaName(at);
  $('title').innerHTML = `<button data-areas aria-expanded="${country}" aria-label="${country ? `Back to ${esc(areaName(at))}` : `${esc(name)}. Choose another area`}"><span>${esc(name)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>`;
  $('title').classList.toggle('long', name.length > 15);
  $('of').parentElement.classList.toggle('away', none);
  if (none) { $('n').textContent = ''; $('of').textContent = !here ? 'No huts here' : here.near && !here.name.startsWith('Near ') ? `Near ${here.near}` : here.name.endsWith(areaName(at)) ? '' : areaName(at); }
}
let restedAt = null, resting = 0;
/** The map in view has come to rest: loads what is there, and brings the panel's names and walks up to date. */
function rested(ids) {
  loadSeen(ids);
  clearTimeout(resting);
  resting = setTimeout(async () => {
    if (placer.isPlacing() || flying) return;
    if (flat()) await followTopo();
    const at = hereId(), c = inSight(), moved = !restedAt || distance(c.lat, c.lon, restedAt.lat, restedAt.lon) > 1500;
    if (!ui.open?.areas) drawTitle(at, false);
    if (moved) restedAt = c;
    if (moved && isGap(at) && !ui.open && ui.tab === 'huts' && document.activeElement?.id !== 'find') redrawHere();
    walks.moved();
  }, 350);
}
let following = false;
/** The topo map has been scrolled into another area, so the panel and the 3D map under it go there too, as they do when the 3D map is scrolled. */
async function followTopo() {
  const c = topo.inSight();
  if (following || c.wide > 60000 || roomIn(regionById(hereId()), c) > 7000) return;
  const next = nextArea(SHEETS, hereId(), (r) => roomIn(r, c));
  if (!next) return;
  following = true;
  try { if (!map || low.on) arrive(next.id); else if (await wander(next.id)) map.focus(c.lat, c.lon); } catch { arrive(next.id); } finally { following = false; }
}

/** An area's huts and road ends, then the neighbouring areas' huts that are on its map, then the campsites. Its own come first, as some names are used twice in the country. */
const nearHuts = (id) => (REGIONS.some((r) => r.id === id) ? [...inRegion(id), ...huts.filter((h) => h.region !== id && onMap(id, h.lat, h.lon))] : []);
const mapPlaces = (id) => [...places.filter((p) => p.region === id), ...nearHuts(id).filter((h) => h.region !== id), ...(REGIONS.some((r) => r.id === id) ? campsOn(id) : [])];
/** Those, then the starts and finishes of guided routes that are at none of them. */
const nearPlaces = (id) => { const known = mapPlaces(id); return [...known, ...guided.places(id, known)]; };
/** The huts close enough to a recording to have been visited on it. */
function hutsAlong(points) {
  let [s, w] = points[0], n = s, e = w;
  for (const p of points) { s = Math.min(s, p[0]); n = Math.max(n, p[0]); w = Math.min(w, p[1]); e = Math.max(e, p[1]); }
  return huts.filter((h) => h.lat > s - 0.01 && h.lat < n + 0.01 && h.lon > w - 0.01 && h.lon < e + 0.01);
}

function keep() {
  save().then((news) => news && synced(true), () => toast('Not saved', 'This browser is blocking storage, so changes will be lost.'));
  syncSoon();
}
let toastTimer;
function toast(title, text = '') {
  $('toast').innerHTML = `<b>${esc(title)}</b>${esc(text)}`;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3600);
}

// ---- Bagging -------------------------------------------------------------
function bag(hut, date = '') {
  const before = medals();
  state.visits[hut.id] = { date, note: '' };
  const list = inRegion(hut.region), n = list.filter((h) => isBagged(h.id)).length;
  const range = REGIONS.find((r) => r.id === hut.region).name;
  press(hut, date);
  toast(`${hut.name} bagged`, n === list.length ? `That is every ${range} hut!` : `${n} of ${list.length} in the ${range} list`);
  cheer(before, look.press ? 2200 : 3600);
}
function unbag(hut) {
  const v = state.visits[hut.id];
  if ((v.note || v.date || v.company || v.condition || v.again) && !confirm(`Remove ${hut.name} from your bagged huts? Its ${v.again ? 'dates, extra visits' : 'date'} and notes will go too. Photos stay.`)) return;
  delete state.visits[hut.id];
}
/** Every visit to a bagged hut, from the record and from recorded tramps. */
const beenTo = (id) => (isBagged(id) ? visitsTo(state.visits[id], state.tramps.flatMap((t) => walkOf(t).passes.filter((p) => p.id === id).map((p) => p.date))) : []);
function visitAgain(hut) {
  const before = medals(), v = state.visits[hut.id];
  (v.again ??= []).push({ date: isoDay(new Date()) });
  keep(); redrawHere();
  $(`again-${v.again.length - 1}`).focus({ preventScroll: true });
  toast(hut.name, `${plural(beenTo(hut.id).length, 'visit')} now`);
  cheer(before, 3600);
}
function dropVisit(hut, i) {
  const v = state.visits[hut.id];
  v.again.splice(i, 1);
  if (!v.again.length) delete v.again;
  keep(); redrawHere();
  $('body').querySelector('[data-again]').focus({ preventScroll: true });
}
const visitCount = (n) => (n > 1 ? `You have been here ${n} times` : 'You have been here once');
function visitsView(h) {
  const list = beenTo(h.id), rows = list.map((x) => (x.by === 'hand'
    ? `<li><input type="date" id="again-${x.i}" data-againdate="${x.i}" value="${x.date}" aria-label="Date of this visit"><button class="x" data-dropvisit="${x.i}" aria-label="Remove this visit">×</button></li>`
    : `<li><span>${x.date ? when(x.date) : 'No date'}</span><small>${x.by === 'tramp' ? 'From a recorded tramp' : 'Bagged'}</small></li>`));
  return `<section id="visits"><h3 id="v-count">${visitCount(list.length)}</h3>${list.length > 1 ? `<ul>${rows.join('')}</ul>` : ''}<button class="alt" data-again>Add another visit</button></section>`;
}
function toggleBag(hut) {
  if (isBagged(hut.id)) unbag(hut); else bag(hut);
  keep(); draw();
}

// ---- Panel ---------------------------------------------------------------
function draw() {
  recolour();
  if (ui.moved && !ui.open) moveIn(ui.moved);
  const at = hereId(), country = !!ui.open?.areas, list = country ? huts : inRegion(at), n = list.filter((h) => isBagged(h.id)).length;
  $('n').textContent = n;
  $('of').textContent = `of ${list.length} huts`;
  drawTitle(at, country);
  $('t-huts').textContent = ui.gap ? 'Walks' : 'Huts';
  $('ticks').style.setProperty('--n', list.length);
  $('ticks').innerHTML = country ? '' : list.map((_, i) => HUT(i < n)).join('');
  for (const t of ['huts', 'plan', 'weather', 'tramps', 'explore']) $(`t-${t}`).setAttribute('aria-selected', (ui.tab === 'garmin' ? 'tramps' : ui.tab) === t); // Garmin is a page of the Tramps tab
  const open = ui.open;
  const view = open?.areas ? areasPage() : open?.path ? trackPage.view(open.path) : open?.journeys ? explorers.view() : open?.journey ? explorers.page(open.journey) : open?.settings ? settingsPage(open.settings) : open?.sos ? sos.view(open.sos) : open?.today ? today.view(open.today, today.current(state.plans).filter((p) => p !== open.today)) : open?.footprints ? footprints.page() : open?.footprint ? footprints.view(open.footprint) : open?.groutes ? guided.page() : open?.groute ? guided.view(open.groute) : open?.peek ? peekView(open.peek) : open?.ready ? readyView() : open?.gear ? gearView(open.gear) : open?.load ? food.view(open.load) : open?.check ? check.view(open.check) : open?.sheet ? sheetView(open.sheet) : open?.watch ? watchView(open.watch) : open?.paper ? paperMaps.view(open.paper) : open?.home ? homeView(open.home) : open?.give ? give.view(open.give) : open?.story ? storyView(open.story) : open?.book !== undefined ? bookView(open.book) : open?.print ? printView() : open?.year !== undefined ? yearView(open.year) : open?.photos ? album.view() : open?.pin ? pins.pinView(open.pin) : open?.pins ? pins.view(open.pins === true ? null : open.pins) : open?.spot ? birds.spotView() : open?.bird ? birds.birdView(open.bird, open.near) : open?.birdsAt ? birds.hutBirds(open.birdsAt) : open?.birds ? birds.view() : open?.leaf ? plants.leafView() : open?.plant ? plants.plantView(open.plant, open.near) : open?.plantsAt ? plants.hutPlants(open.plantsAt) : open?.plants ? plants.view() : open?.name ? names.view(open.name) : open?.names ? names.listView() : open?.fall ? falls.fallView(open.fall) : open?.falls ? falls.view() : open?.tide ? tides.tideView(open.tide) : open?.tides ? tides.view() : open?.dip ? dips.dipView(open.dip) : open?.cave ? caves.caveView(open.cave) : open?.dips ? dips.view() : open?.bridge ? bridges.bridgeView(open.bridge) : open?.bridges ? bridges.view() : open?.caves ? caves.view() : open?.coast ? coast.coastView(open.coast) : open?.coasts ? coast.view() : open?.relic ? relics.relicView(open.relic) : open?.relics ? relics.view() : open?.tree ? trees.treeView(open.tree) : open?.trees ? trees.view() : open?.lost ? lost.lostView(open.lost) : open?.losts ? lost.view() : open?.korero ? korero.storyView(open.korero) : open?.koreros ? korero.view() : open?.water ? trout.troutView(open.water) : open?.trouts ? trout.view() : open?.wreck ? wrecks.wreckView(open.wreck) : open?.wrecks ? wrecks.view() : open?.strange ? strange.taleView(open.strange) : open?.stranges ? strange.view() : open?.secret ? mystery.spotView(open.secret) : open?.secrets ? mystery.view() : open?.rock ? rocks.view(open.rock) : open?.rocks ? rocks.listView(open) : open?.iceage ? iceAge.view() : open?.lostbird ? iceAge.birdView(open.lostbird) : open?.badge ? badgeView(open.badge) : open?.badges ? badgesView() : open?.walks ? walks.view(open) : open?.walk ? walks.walkView(open.walk) : open?.walked ? walkedView() : open?.araroa ? araroa.view() : open?.stage ? araroa.stageView(open.stage) : open?.takeout ? album.takeoutView() : open?.next ? nextView() : open?.finish ? finish.view(ui.region) : open?.where ? where.view() : open?.end ? ends.endView(open.end) : open?.ends ? ends.endsView(ui.region) : open?.research ? research.view() : open?.huntlog ? pins.huntView() : open?.hunt ? hunting.view(huntDate()) : open?.land ? access.view([...lands.values()].find((l) => l)?.date) : open?.steep ? steep.view() : open?.signal ? signal.view([...signals.values()].find((s) => s)) : open?.alerts ? alerts.view(ui.region, REGIONS.find((r) => r.id === ui.region).long) : open?.camp ? campsites.campView(open.camp) : open?.camps ? campsites.view(ui.region) : open?.hut ? hutView(open.hut) : open?.plan ? planView(open.plan) : open?.joining ? joinView(open.joining) : open?.planned ? plannedView(open.planned) : open?.here ? hereView(open.here) : open?.tramp ? trampView(open.tramp)
    : { huts: hutList, plan: planList, weather: () => forecast.view(ui.region), tramps: trampList, garmin: garminView, explore: exploreView }[ui.tab]();
  $('panel').classList.toggle('deep', !!open);
  for (const id of new Set([ui.region, open?.tramp?.region, open?.hut?.region, open?.camp?.region, openPlan()?.region])) if (id && !networks[id]) need(id).catch(() => {});
  listPlaces(openPlan()?.region ?? ui.region);
  $('body').innerHTML = (ui.finding && !open && ui.tab === 'huts' ? '' : ui.gap && !open && ui.tab === 'huts' ? `${walks.nearby()}<h3>The nearest huts</h3><p>These are in <strong>${esc(areaName(ui.region))}</strong>.</p>` : ui.gap && !open && !['garmin', 'explore'].includes(ui.tab) ? `<p class="nearest">The nearest huts to ${esc(placeHere()?.name.replace(/^Near /, '') ?? areaName(ui.gap))} are in <strong>${esc(areaName(ui.region))}</strong>, shown here.</p>` : '') + view;
  if (!open && ui.tab === 'garmin') garmin.shown();
  if (open?.watch) watchApp.shown();
  if (!open && ui.tab === 'weather' && forecastFor !== ui.region) { forecastFor = ui.region; forecast.load(ui.region); }
  if (open?.hut) jumpBar();
  drawExtras(open);
  if (open?.settings === 'downloads') tellRoom();
  if (open?.today) today.shown(open.today);
  sos.shown();
  album.fill($('body'));
  thenNow.fill($('body'));
  back.fill($('body')).catch(() => {});
  album.drawMarks(look.photos);
  pins.drawMarks(look.pins, look.huntpins);
  mystery.drawMarks();
  show('paintHuts', isBagged, open?.hut?.id ?? null);
  if (open?.journey !== stepped) { stepped = open?.journey; explorers.drawMarks(); }
  const going = openPlan();
  show('setPlanning', going ? [...new Set(planLegs(going).flatMap((l) => [l.from?.id, l.to?.id]).filter(Boolean))] : null);
  show('setOpenEnd', (open?.end ?? open?.camp ?? open?.name ?? open?.fall ?? open?.dip ?? open?.bridge ?? open?.cave ?? open?.coast ?? open?.relic ?? open?.lost ?? open?.korero ?? open?.wreck ?? open?.tree ?? open?.strange ?? open?.secret ?? open?.water ?? open?.tide)?.id ?? null);
  picker.check();
  trail.note();
}
let stepped; // the journey whose stops are on the maps
const PARTS = [['Alerts', /DOC alert/], ['Research', /^Research/], ['Getting there', /^(Road ends|DOC tracks)/], ['History', /^History|^Trip reports/], ['Nearby', /^(Names|Waterfalls|Hot springs|Bridges|Trout|Glowworms|Lighthouses|Lost huts|Māori stories|Plane wrecks|Giant trees|Strange tales)|rock here/], ['Birds and plants', /^(Birds|Trees|The Ice Age)/], ['View', /^The (view|sky)/], ['Photos', /^Photos/], ['Your tramps', /^(In your plans|Tramps through)/]];
/** A row of buttons to the parts of a long hut page. It stays at the top while the page is read. */
function jumpBar() {
  const heads = [...$('body').querySelectorAll('h3')], bar = document.createElement('nav');
  bar.className = 'jump'; bar.setAttribute('aria-label', 'On this page');
  bar.innerHTML = PARTS.map(([name, is], i) => { const h = heads.find((x) => is.test(x.textContent.trim())); if (!h) return ''; h.id ||= `part-${i}`; return `<button data-jump="${h.id}">${name}</button>`; }).join('');
  if (bar.children.length > 2) $('body').querySelector('.figs').after(bar);
}
function go(open, tab = ui.tab) {
  menu.close();
  birds.hush();
  ui.open = open; ui.tab = tab; ui.msg = ''; ui.finding = false; forecastFor = null;
  draw();
  $('body').scrollTop = 0;
  if (innerWidth <= 760 && $('body').offsetHeight < 100) snap(stops()[1]); // there is something to read, so lift the panel
  drawLines();
}
/** The tramps of the area in view, and those filed under another whose map overlaps this one. */
const trampsHere = () => { const here = hereId(); return state.tramps.filter((t) => t.region === ui.region || t.region === here || crosses(here, t.points)); };
/** Whether the page that is open has lines of its own on the maps, so that the planned tramps step aside. */
const ownLines = () => { const o = ui.open; return !!(o?.joining ?? o?.tramp ?? o?.story ?? openPlan() ?? o?.footprint ?? o?.walk ?? o?.path ?? o?.journey ?? o?.araroa ?? o?.stage ?? o?.finish ?? (o?.walked && o.track)); };
/** The colour of every plan still to come, by its id, with those waiting for an answer. */
const plansToCome = () => toCome([...state.plans, ...give.waiting()], isoDay(new Date()));
/** The planned tramps of the area in view, the soonest first: [{ p, tint, legs }]. Another area's show where they cross onto this map, once its tracks are here. */
function plannedHere() {
  const here = hereId();
  return plansToCome().filter(({ p }) => p.region === ui.region || p.region === here || networks[p.region]).map((x) => ({ ...x, legs: planLines(x.p).map((l) => ({ ...l, tint: x.tint })) }))
    .filter(({ p, legs }) => legs.length && (p.region === ui.region || p.region === here || pieces(legs).some((pts) => crosses(here, pts))));
}
let plansDrawn = []; // the planned tramps whose lines are on the maps
/** The key tells only of the plans in the part of the map on the screen. keyed: [{ legs, lines, plan }], where plan is the name and colour of one shown among others. */
const tellKey = createMapKey($('key'), (id) => guided.find(id));
let keyed = [], looking = 0;
function drawKey() {
  const on = flat() ? topo : map, seen = on ? keyed.filter((x) => x.lines.some((pts) => on.sees(pts))) : [];
  tellKey(seen.flatMap((x) => x.legs), seen.flatMap((x) => x.plan ?? []));
}
/** The map has moved. It can say so for every picture, so the key follows a few times a second. */
const lookedAt = () => { if (keyed.length && !looking) looking = setTimeout(() => { looking = 0; drawKey(); }, 250); };
const keyOf = (legs, plan) => ({ legs, plan, lines: pieces(legs.filter((l) => l.way || (l.from && l.to))) });
function drawLines() {
  const j = ui.open?.joining;
  keyed = [];
  if (j) show('showTracks', [j.t, ...j.on].map((t) => t.points));
  else if (ui.open?.tramp ?? ui.open?.story) show('showTracks', [(ui.open.tramp ?? ui.open.story).points]);
  else if (openPlan()) { const legs = markGuides([...planLines(openPlan()), ...goingOn(openPlan())], guided.find); keyed = [keyOf(legs)]; show('showPlan', steep.linesOf(openPlan()), legs); }
  else if (ui.open?.footprint) show('showPlan', footLine());
  else if (ui.open?.walk) show('showPlan', walks.lines(ui.open.walk));
  else if (ui.open?.path) show('showPlan', trackPage.lines(ui.open.path));
  else if (ui.open?.journey) show('showPlan', explorers.lines(ui.open.journey));
  else if (ui.open?.araroa || ui.open?.stage) { map?.showPlan(araroa.lines(ui.open, false)); topo?.showPlan(araroa.lines(ui.open, true)); }
  else if (ui.open?.finish) show('showPlan', finish.lines(ui.region));
  else if (ui.open?.walked && ui.open.track) show('showPlan', leftOf(ui.open.track));
  else {
    plansDrawn = look.planned ? plannedHere() : [];
    keyed = plansDrawn.map(({ p, tint, legs }) => keyOf(markGuides(legs, guided.find), { name: p.name, tint }));
    show('showTracks', look.recorded ? trampsHere().map((t) => t.points) : [], look.tracks && look.walked, [...plansDrawn].reverse().flatMap((x) => x.legs)); // the soonest on top
  }
  topo?.showWalked(!(ui.open?.tramp ?? ui.open?.story ?? openPlan() ?? ui.open?.finish ?? ui.open?.walk ?? ui.open?.path ?? ui.open?.journey ?? ui.open?.footprint ?? ui.open?.araroa ?? ui.open?.stage));
  drawKey();
  steep.drawMarks();
}

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function hutRows(list, away = false) {
  return list.map((h) => {
    const v = state.visits[h.id], times = v && !away ? beenTo(h.id).length : 0;
    const warn = alerts.mark(h), sub = away ? `${areaName(h.region)}${v ? ', bagged' : ''}` : v ? [v.date ? when(v.date) : 'Bagged', times > 1 && `${times} visits`].filter(Boolean).join(', ') : [h.closed && 'Closed', h.bunks && plural(h.bunks, 'bunk'), h.type].filter(Boolean).join(', ');
    return `<li class="hut"><button class="tick" data-bag="${h.id}" aria-pressed="${!!v}" aria-label="${esc(h.name)} bagged">${HUT(v)}</button>`
      + `<button class="row" data-hut="${h.id}"><span><strong>${esc(h.name)}</strong><small>${esc(sub)}${warn && `${sub ? ', ' : ''}<b class="warned">${warn}</b>`}</small></span><small>${metres(h.alt)}</small></button></li>`;
  }).join('');
}
function filteredHuts() {
  const q = plain(ui.find.trim());
  return inRegion().filter((h) => (!q || plain(h.name).includes(q))
    && (ui.filter === 'all' || (ui.filter === 'bagged') === isBagged(h.id)));
}
/** Huts in other areas, and campsites anywhere, that match what was typed. */
function elsewhere() {
  const q = plain(ui.find.trim());
  if (q.length < 2) return '';
  const found = huts.filter((h) => h.region !== ui.region && plain(h.name).includes(q)).sort((a, b) => !plain(a.name).startsWith(q) - !plain(b.name).startsWith(q) || a.name.localeCompare(b.name, 'en-NZ'));
  const tents = camps.filter((c) => plain(c.name).includes(q)).sort((a, b) => (b.region === ui.region) - (a.region === ui.region) || a.name.localeCompare(b.name, 'en-NZ'));
  return (found.length ? `<li class="apart"><h3>Elsewhere in New Zealand</h3></li>${hutRows(found.slice(0, 40), true)}` : '')
    + walks.matching(q) + falls.matching(q) + dips.matching(q) + bridges.matching(q) + trout.matching(q) + caves.matching(q) + coast.matching(q) + relics.matching(q) + trees.matching(q) + lost.matching(q) + wrecks.matching(q) + strange.matching(q)
    + (tents.length ? `<li class="apart"><h3>Campsites</h3></li>${tents.slice(0, 40).map((c) => campsites.row(c, true)).join('')}` : '');
}
const hutListInner = () => ((look.stamps && ui.grid ? stampGrid : hutRows)(filteredHuts()) || (elsewhere() ? '' : '<li><p>No huts match.</p></li>')) + elsewhere();
function stampGrid(list) {
  return list.map((h) => {
    const v = state.visits[h.id];
    return `<li><button data-hut="${h.id}" class="${v ? '' : 'todo'}" aria-label="${esc(h.name)}, ${v ? 'bagged' : 'not bagged'}">${stamp(h, { bagged: !!v, date: v?.date ?? '' })}</button></li>`;
  }).join('');
}
function finished() {
  if (!inRegion().every((h) => isBagged(h.id))) return '';
  const name = REGIONS.find((r) => r.id === ui.region).long;
  return `<div class="msg"><p><strong>You have bagged every hut in the list for the ${name}.</strong></p>${posters() && REGIONS.find((r) => r.id === ui.region).poster !== false ? '<button class="go" data-poster>Save your poster</button>' : ''}</div>`;
}
async function savePoster() {
  const id = ui.region;
  try {
    const blob = await posters().posterPng(id, { visits: state.visits });
    download(blob, `${id}-huts.png`);
  } catch { toast('The poster did not save', 'Try again, or use another browser.'); }
}
// ---- Drawings made from the terrain --------------------------------------
async function drawExtras(open) {
  if (open?.home) return drawHome(open.home);
  if (open?.year !== undefined) return drawCards(open.year);
  if (open?.hut) night.fill(open.hut);
  const sky = $('skyline'), sheet = $('sheet');
  if (!sky && !sheet) return;
  const region = REGIONS.find((r) => r.id === (open.hut?.region ?? ui.region));
  try {
    const grid = await loadHeights(region.id);
    if (sheet?.isConnected) await drawPrint(sheet, region, grid, huts, state.visits, 1000);
    if (sky?.isConnected) {
      const seen = drawSkyline(sky.querySelector('.view'), open.hut, region, grid, huts, isBagged);
      sky.querySelector('small').textContent = `${seen.length ? `${plural(seen.length, 'other hut')} in sight on a clear day.` : 'No other hut in sight.'} Drawn from the shape of the land, with heights stretched. Trees are left out.`;
    }
  } catch { (sky ?? sheet).replaceWith('The terrain did not load, so this could not be drawn.'); }
}
function printView() {
  const name = REGIONS.find((r) => r.id === ui.region).long;
  return `<button class="back" data-back>Done</button><h2>${name} in lines</h2>
    <canvas id="sheet" width="1000" height="1414" role="img" aria-label="${name} drawn in lines, with your bagged huts in orange"></canvas>
    <button class="go" data-saveprint>Save to print</button>
    <h3>The range on film</h3><p>A short clip flying over ${name} at dawn with your huts on it.</p><button class="alt" data-film>Make a video</button>
    <h3>A range you can hold</h3><p>A file for a 3D printer, 18 cm along the longest side, with a small house standing on each hut you have bagged. Heights are stretched two and a half times.</p><button class="alt" data-solid>Save 3D print file</button>`;
}
async function saveSolid() {
  const region = REGIONS.find((r) => r.id === ui.region);
  try {
    const [{ solid, stl }, grid] = await Promise.all([import('./look/solid.js'), loadHeights(region.id)]);
    download(new Blob([stl(solid(region, grid, inRegion().filter((h) => isBagged(h.id))).triangles, `${region.long}, New Zealand`)], { type: 'model/stl' }), `${region.id}-3d-print.stl`);
  } catch { toast('The 3D file did not save', 'Try again, or use another browser.'); }
}
async function savePrint() {
  const region = REGIONS.find((r) => r.id === ui.region);
  try { download(await printPng(region, await loadHeights(region.id), huts, state.visits), `${region.id}-lines.png`); }
  catch { toast('The print did not save', 'Try again, or use another browser.'); }
}
// ---- Your tramping year --------------------------------------------------
const yearButton = () => (look.year && (Object.keys(state.visits).length || state.tramps.length) ? `<button class="lines" data-year="${yearsOf(state)[0] ?? ''}"><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M14 5h16v18H14zM9 8l-5 1 3 13 4-1M35 8l5 1-3 13-4-1M18 17l4-5 3 3 2-2 3 4"/></svg>Your tramping year</button>` : '');
// ---- Badges --------------------------------------------------------------
const walked = new WeakMap(); // tramp -> what the badges need from it, as a track never changes
function walkOf(t) {
  if (!walked.has(t)) {
    const { m, visits } = facts(t);
    walked.set(t, { km: m.km.at(-1), climb: m.climb.at(-1), date: t.date, area: t.region, ...kindOfWalk(t.points, m.km, visits, (s) => isoDay(new Date(s * 1000))), passes: visits.map((v) => ({ id: v.hut.id, date: t.points[v.at][3] ? isoDay(new Date(t.points[v.at][3] * 1000)) : t.date })) });
  }
  return walked.get(t);
}
const namesButton = () => '<button class="lines" data-names><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M24 5C19 2 12 1.5 4 2v17c8-.5 15 0 20 3 5-3 12-3.5 20-3V2c-8-.5-15 0-20 3zv17M10 8q5-.2 9 1M10 13q5-.2 9 1M38 8q-5-.2-9 1M38 13q-5-.2-9 1"/></svg>Place name stories</button>';
function medals() {
  const tramps = state.tramps.map(walkOf);
  return badges({ huts, visits: state.visits, passes: tramps.flatMap((t) => t.passes), tramps, pins: trackNotes(state.pins), here: ui.region, bridges: bridges.all(), crossed: state.bridges });
}
/** Shows any badge earned since `before` was worked out, once whatever is on the screen has gone. */
function cheer(before, wait = 0) {
  if (!look.badges) return;
  const won = fresh(before, medals());
  if (!won.length) return;
  setTimeout(() => {
    award(patchSvg(won[0]));
    toast(won.length > 1 ? `${won.length} badges earned` : 'Badge earned', won.map((b) => b.name).join(', '));
  }, wait);
}
const badgeButton = () => (look.badges ? '<button class="lines" data-badges><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M14 2h20v10q0 7-10 10-10-3-10-10zM24 6l1.8 3.8 4 .5-3 2.7.8 4-3.6-2-3.6 2 .8-4-3-2.7 4-.5z"/></svg>Challenges and badges</button>' : '');
const patchButton = (b) => `<li><button data-badge="${b.id}" aria-label="${esc(b.name)}, ${earned(b) ? 'earned' : esc(b.say)}">${patchSvg(b)}</button></li>`;
function badgesView() {
  const list = medals(), won = list.filter(earned), next = closest(list);
  return `<button class="back" data-back>Done</button><h2>Challenges and badges</h2>
    <div class="won"><b>${won.length}</b><span>of ${list.length} earned</span></div>
    ${next.length ? `<h3>Nearly there</h3>${next.map((b) => `<button class="nextbadge" data-badge="${b.id}">${patchSvg(b)}<span><strong>${esc(b.name)}</strong><small>${esc(b.what)}</small><b>${esc(b.say)}</b></span></button>`).join('')}` : ''}
    ${FAMILIES.map(([id, title]) => { const mine = list.filter((b) => b.family === id); return `<h3>${title}</h3><ul class="patches">${[...mine.filter(earned), ...mine.filter((b) => !earned(b))].map(patchButton).join('')}</ul>`; }).join('')}`;
}
function badgeView(id) {
  const b = medals().find((x) => x.id === id);
  if (!b) return '<button class="back" data-badges>All badges</button><p>This badge is not on the list any more.</p>';
  const undated = b.dated && !earned(b) ? Object.values(state.visits).filter((v) => !v.date).length : 0, left = b.left ?? [];
  const order = [...left].sort((x, y) => (y.region === ui.region) - (x.region === ui.region) || x.region.localeCompare(y.region) || x.name.localeCompare(y.name, 'en-NZ'));
  return `<button class="back" data-badges>All badges</button><div class="bigpatch">${patchSvg(b)}</div><h2>${esc(b.name)}</h2><p>${esc(b.what)}</p>
    <p class="say"><b>${earned(b) ? 'Earned' : esc(b.say)}</b></p>
    ${!earned(b) && b.still ? `<p>Still to come: ${esc(b.still)}.</p>` : ''}
    ${undated ? `<p><small>Only visits with a date count here. ${plural(undated, 'bagged hut')} ${undated === 1 ? 'has' : 'have'} no date, so add any you remember on the hut pages.</small></p>` : ''}
    ${left.length ? `<h3>${plural(left.length, 'hut')} to go</h3><ul>${hutRows(order.slice(0, 60), new Set(left.map((h) => h.region)).size > 1)}</ul>${left.length > 60 ? `<p><small>And ${left.length - 60} more.</small></p>` : ''}` : ''}`;
}
function yearView(year) {
  const s = tally(state, huts, year), years = yearsOf(state);
  return `<button class="back" data-back>Back</button><h2>${year || 'All years'}</h2>
    ${years.length ? `<div class="seg years">${['', ...years.slice(0, 4)].map((y) => `<button data-year="${y}" aria-pressed="${y === year}">${y || 'All years'}</button>`).join('')}</div>` : ''}
    ${s.undated ? `<p>${year ? `${plural(s.undated, 'bagged hut')} without a date ${s.undated === 1 ? 'counts' : 'count'} under All years only.` : `${plural(s.undated, 'hut')} ${s.undated === 1 ? 'has' : 'have'} no date. Add dates on the hut pages and each year gets its own cards.`}</p>` : ''}
    <div class="cards">${cardsFor(s).map(([k, t]) => `<figure><canvas data-draw="${k}" width="1080" height="1350" role="img" aria-label="${t}"></canvas><button class="go" data-card="${k}">${canShare() ? 'Share' : 'Save'} <span class="sr">${t}</span></button></figure>`).join('')}</div>
    <h3>A yearbook to print</h3><p>${year ? `Your ${year}` : 'Everything so far'} as a book: the tramps with their maps, photos and words, and a page of hut stamps.</p><button class="alt" data-book="${year}">Make the yearbook</button>`;
}
const cardOpt = () => ({ visits: state.visits, loadHeights, art: artwork() });
async function drawCards(year) {
  const s = tally(state, huts, year);
  for (const c of $('body').querySelectorAll('[data-draw]')) {
    try { await drawCard(c, c.dataset.draw, s, { ...cardOpt(), width: 720 }); }
    catch { c.replaceWith('This card could not be drawn. Check the connection and open it again.'); }
  }
}
const canShare = () => { try { return !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }); } catch { return false; } };
async function shareCard(kind, year) {
  const name = `tramping-${year || 'so-far'}-${kind}.png`;
  try {
    const blob = await cardPng(kind, tally(state, huts, year), cardOpt());
    if (!canShare()) return download(blob, name);
    await navigator.share({ files: [new File([blob], name, { type: 'image/png' })] });
  } catch (e) { if (e.name !== 'AbortError') toast('The card did not save', 'Try again, or use another browser.'); }
}
// ---- Settings ------------------------------------------------------------
const settingsNotes = () => ({
  downloads: !packs ? 'Choose what to keep for when there is no reception' : packs.saving() ? `Saving: ${mapsHere()}` : `${mapsHere()} saved`,
  account: account.email ? `Signed in as ${esc(account.email)}` : 'Not signed in. Your record is on this device only',
  links: share.count() ? `${plural(share.count(), 'link')} on` : 'None on',
});
const mapsHere = () => { const { have, total } = packs.progress(keptMaps()); return have < total ? `${megabytes(have)} of ${megabytes(total)}` : megabytes(have); };
function downloadsPage() {
  const count = (list) => list.filter((r) => isKept(r.id)).length, gaps = SHEETS.filter((r) => isGap(r.id)), left = leftToKeep();
  return `<p>${left ? `You are keeping ${count(REGIONS)} of ${REGIONS.length} hut areas and ${count(gaps)} of ${gaps.length} places between them.` : 'You are keeping all of New Zealand.'} Anything kept here opens with no reception.</p>
    ${packs ? `<div id="allsave">${allSaveView()}</div>` : ''}
    ${packs && !keepsAll() ? `<h3>The areas you keep</h3><div id="toposave">${topoSaveView()}</div>` : ''}
    <h3>Which areas to keep</h3>${left ? `<button class="alt" data-keepall>Save all of New Zealand without the old maps (${megabytes(left)})</button>` : ''}<button class="alt" data-areas>Choose areas one by one</button>
    <p id="room" class="room"></p>
    ${packs ? `<h3>Old maps</h3><div id="oldsave">${oldSaveView()}</div>` : ''}`;
}
// ---- Everything --------------------------------------------------------------
/** How much of all there is to keep is on this device: maps old and new, 3D maps, paintings, guides, calls and music, in bytes. */
function allThere() {
  countUp();
  const maps = packs.progress(everyMap());
  return Object.values(filesIn).reduce((n, f) => ({ have: n.have + f.have, total: n.total + f.total }), maps);
}
let photosAway = 0; // how many of the person's own photos are not here in full
function allSaveView() {
  const { have, total } = allThere(), left = total - have, photos = photosAway ? ` ${plural(photosAway, 'photo')} of yours still to come.` : '';
  if (!Object.keys(filesIn).length || !packs.sizeOf('nz')) return '<p role="status">Looking at what is saved…</p>';
  if (!keepsAll()) return `<button class="go" data-getall>Download everything (${megabytes(left)})</button><p><small>The whole country: every topo map, old map, 3D map, track, painting, guide and bird call, and your own photos. It all works with no reception, and stays until you take it off.</small></p>`;
  if (left < 5e5 && !packs.wants(everyMap())) return `<p role="status"><b>Everything is on this device</b> (${megabytes(total)}).${photos} Anything new on the site saves by itself when you open it on Wi-Fi.</p>`;
  const busy = packs.saving() || savingFiles();
  return `<p role="status">${packs.waiting() ? 'Waiting for the connection. Saved so far' : busy ? 'Downloading everything' : 'Downloading everything has stopped'}: ${megabytes(have)} of ${megabytes(total)}, ${megabytes(left)} to go.${photos}</p>${bar(have, total)}${busy ? `${stayNote()}<button class="link" data-topopause>Pause</button>` : `${saveTrouble ? `<p>${saveTrouble}</p>` : ''}<button class="go" data-toposave>Carry on (${megabytes(left)})</button>`}`;
}
async function getEverything() {
  if (!navigator.onLine) return toast('You are offline', 'Download everything when you have reception.');
  const { have, total } = allThere(), left = total - have, { quota = Infinity, usage = 0 } = await navigator.storage?.estimate?.().catch(() => ({})) ?? {};
  if (left > quota - usage) return toast('Not enough room', `Everything needs ${megabytes(left)} more, and this browser can give ${megabytes(quota - usage)}. Make some room on this device, or save the areas you need.`);
  if (!confirm(`Download everything? It is ${megabytes(left)}, so use Wi-Fi and keep the site open. If it stops, it carries on from there.`)) return;
  navigator.storage?.persist?.().catch(() => {});
  keepAreas(SHEETS.map((r) => r.id), true); keepEveryOld(true); keepOld(true);
  if (!look.old) setLook('old', true);
  oldButton();
  paused = false;
  const job = saveTopo(undefined, true);
  draw();
  await job;
}
/** Fetches full copies of the person's own photos, on a device that keeps everything. They are only online once signed in. */
let fetching = null;
const saveMine = () => (fetching ??= (async () => {
  if (!keepsAll()) return;
  let away = await notHere(photoIds());
  photosAway = away.length;
  while (away.length && navigator.onLine && !paused && !low.on) {
    const id = away.pop();
    await thumbUrl(id);
    if (!await fullPicture(id)) break; // signed out, or it has not been sent from the other device yet
    photosAway = away.length;
  }
  drawSaving();
})().catch(() => {}).finally(() => { fetching = null; }));
// The old maps of the home areas are saved with those areas. The rest of the country's are a download of their own.
let oldFirst = false; // someone asked for the home areas' old maps, so they go ahead of the rest
const oldHere = () => oldPacks(keptAreas().filter((id) => HOME.includes(id)));
const mapsWanted = () => { const ids = allMaps(), old = oldFirst && look.old ? oldHere() : []; return [...old, ...ids.filter((id) => !old.includes(id))]; };
const bar = (have, total) => `<div class="bar"><i class="y" style="width:${total ? have / total * 100 : 0}%"></i></div>`;
function oldSaveView() {
  const all = packs.progress(oldMaps()), left = megabytes(all.total - all.have);
  if (!all.total) return '<p>The list of old maps has not arrived. Try again when you have reception.</p>';
  if (look.old && keepsEveryOld()) {
    const off = '<div><button class="link" data-oldoff>Take them off this device</button></div>';
    if (keepsAll()) return `<p>The old maps of all New Zealand (${megabytes(all.total)}) are part of everything.</p>${off}`;
    if (!packs.wants(oldMaps())) return `<p role="status">Old maps of all New Zealand from 1939, 1969, 1979 and 1999 are saved (${megabytes(all.total)}). They work with no reception.</p>${off}`;
    const shown = `${megabytes(all.have)} of ${megabytes(all.total)}`;
    if (!packs.saving()) return `<p>${saveTrouble || 'Old maps of all New Zealand are not all here yet.'}</p><button class="alt" data-oldsave="all">Carry on downloading (${left})</button>${off}`;
    if (!oldNow && packs.wants(keptMaps())) return `<p role="status">Old maps of all New Zealand come next, once today's maps are saved: ${shown}</p>${bar(all.have, all.total)}${off}`;
    return `<p role="status">${packs.waiting() ? 'Waiting for the connection. Old maps saved so far' : 'Saving old maps of all New Zealand'}: ${shown}</p>${bar(all.have, all.total)}${stayNote()}<button class="link" data-topopause>Pause</button>${off}`;
  }
  return `<p>Maps from 1939, 1969, 1979 and 1999. With no reception, only the ones saved here will show.</p>${homeOldView()}
    <button class="alt" data-oldsave="all">Download old maps of all New Zealand (${left})</button>
    <p><small>This comes after today's maps, so it doesn't slow them down. It is a big download, so Wi-Fi is best.</small></p>`;
}
/** The old maps of the home areas, which come with those areas. */
function homeOldView() {
  const { have, total } = packs.progress(oldHere()), names = new Intl.ListFormat('en-NZ').format(keptAreas().filter((id) => HOME.includes(id)).map((id) => esc(regionById(id).name)));
  if (!total) return '';
  if (look.old && !packs.wants(oldHere())) return `<p role="status">Saved for ${names} (${megabytes(total)}).</p>`;
  if (look.old && packs.saving() && (oldFirst || have)) return `<p role="status">Saving them for ${names}: ${megabytes(have)} of ${megabytes(total)}</p>${bar(have, total)}`;
  return `<button class="alt" data-oldsave="home">${have ? 'Carry on downloading' : 'Download'} just ${names} (${megabytes(total - have)})</button>`;
}
let oldNow = false; // only the old maps are being saved, not today's before them
async function saveOld(every) {
  if (!navigator.onLine) return toast('You are offline', 'Download the old maps when you have reception.');
  if (every) { keepEveryOld(true); navigator.storage?.persist?.().catch(() => {}); } else oldFirst = true;
  if (!look.old) { setLook('old', true); keepOld(true); oldButton(); draw(); }
  if (packs.saving()) return drawSaving(); // they come next, once what is on its way is here
  if (every && onWifi() && packs.wants(keptMaps())) return saveTopo(undefined, true); // today's maps first
  saveTrouble = '';
  oldNow = true;
  try { // only these, so that no more is fetched on mobile data than the button said
    const job = packs.saveAll(drawSaving, () => (every ? (keepsEveryOld() ? oldMaps() : []) : oldHere()), true);
    drawSaving();
    await job;
    oldNow = false;
    autoTopo();
  } catch (e) { saveTrouble = troubleOf(e); } finally { oldNow = false; }
  drawSaving();
}
/** Takes the old maps off this device, but for those that come with the home areas. */
async function dropOld() {
  if (!confirm('Take the old maps of all New Zealand off this device? You can download them again.')) return;
  keepEveryOld(false);
  await dropSpare(oldMaps());
  drawSaving();
}
/** Deletes those of these packs that this device is no longer to hold. */
async function dropSpare(ids) {
  const keep = allMaps();
  for (const id of ids) if (!keep.includes(id)) await packs?.dropArea(id);
}
/** How much this site takes up on the device, once the browser has worked it out. */
async function tellRoom() {
  const { usage, quota } = await navigator.storage?.estimate?.().catch(() => ({})) ?? {};
  if (usage && $('room')) $('room').innerHTML = `<small>This site uses about ${megabytes(usage)} on this device${quota > usage ? `, and the browser allows ${megabytes(quota - usage)} more` : ''}.</small>`;
}
const settingsPage = (page) => settingsView(page, {
  notes: settingsNotes, msg: ui.msg,
  parts: {
    downloads: downloadsPage,
    account: () => `<h3>Phone and computer</h3><div id="account">${accountView()}</div><div id="notify">${notify.view()}</div><h3>Garmin</h3><p>Link your watch and bring in tramps on the Garmin page.</p><button class="alt" data-tab="garmin">Go to the Garmin page</button>`,
    backup: () => '<p>Save a copy of your huts, plans, tramps and track notes as a file. Photos are not in it.</p><button class="go" data-backup>Save a backup</button><button class="alt" data-restore>Load a backup</button><input type="file" id="file" accept=".json" aria-label="Backup file" tabindex="-1">',
    links: () => `<p>Turning a link off deletes what it showed.</p>${share.all()}${give.all((id) => { const p = byId(state.plans, id); return p && (p.name || 'Untitled plan'); })}`,
  },
});
/** Brings the lines under the settings rows up to date. */
function tellSettings() {
  if (ui.open?.settings) for (const [k, text] of Object.entries(settingsNotes())) { const el = $('body').querySelector(`[data-note="${k}"]`); if (el) el.innerHTML = text; }
}
/** Shows a change to a switch on the maps. */
async function flip(k) { setLook(k, !look[k]); map?.setStyle(look.map, look.names); await switched(k); }
const WASHES = ['land', 'hunting', 'rockmap', 'steep']; // each colours the whole ground, so only one of them is on at a time
async function switched(k) {
  if (WASHES.includes(k)) { if (look[k]) for (const other of WASHES) if (other !== k && look[other]) setLook(other, false); drawLand(); seeLand([hereId()]); }
  if (k === 'climbs') drawLines();
  if (k === 'glow') show('glowAgain');
  if (k === 'rock' && !look.rock) show('tell');
  if (k === 'signal') { drawSignal(); seeSignal([hereId()]); }
  if (k === 'iceage') iceAge.changed();
  // The orange comes from the recordings, so the two go off together, and it can't be on without them.
  if (k === 'recorded') setLook('walked', look.recorded);
  if (k === 'walked' && look.walked) setLook('recorded', true);
  if (k === 'tracks' || k === 'walked' || k === 'recorded') { drawRoutes(); drawLines(); }
  if (k === 'planned') {
    drawLines();
    if (!$('body').contains(document.activeElement)) redrawHere(); // the plans' cards have the colours too
    if (look.planned) {
      const n = plannedHere().length;
      if (!n) toast('No tramps planned here', 'Plans you make for this area will show on the map.');
      else toast(`${plural(n, 'planned tramp')} here`, ownLines() ? 'They show when you close this page.' : 'Tap one on the map to open it.');
    }
  }
  if (k === 'ends') drawEnds();
  if (k === 'old') await switchOld();
  if (k === 'camps') drawCamps();
  if (k === 'guided') { drawGuided(); drawRoutes(); }
  if (k === 'origins') names.drawMarks();
  if (k === 'falls') { falls.drawMarks(); names.drawMarks(); }
  if (k === 'waters') waters.drawMarks();
  if (k === 'tides') tides.drawMarks();
  if (k === 'dips') dips.drawMarks();
  if (k === 'bridges') bridges.drawMarks();
  if (k === 'caves') caves.drawMarks();
  if (k === 'coast') coast.drawMarks();
  if (k === 'relics') relics.drawMarks();
  if (k === 'lost') lost.drawMarks();
  if (k === 'korero') korero.drawMarks();
  if (k === 'wrecks') wrecks.drawMarks();
  if (k === 'trees') trees.drawMarks();
  if (k === 'strange') strange.drawMarks();
  if (k === 'secrets') mystery.drawMarks();
  if (k === 'trout') trout.drawMarks();
  if (k === 'moods') followLight();
  if (k === 'rivers') map?.setRivers(look.rivers);
  if (k === 'light' || k === 'weather') { skybar.changed(); sunButton(); }
}
async function startLookAgain() {
  if (!confirm('Put the map style and every switch back to how they started? Your huts, plans and saved maps are not touched.')) return;
  const changed = resetLook();
  sunButton();
  await map?.setStyle(look.map, look.names);
  for (const k of changed) await switched(k);
  draw(); drawLines();
}
function hutList() {
  const seg = [['all', 'All'], ['bagged', 'Bagged'], ['todo', 'To go']];
  return `${ui.finding ? '' : today.button(state.plans) + back.card()}<input type="search" id="find" placeholder="Find any hut in New Zealand" aria-label="Find any hut in New Zealand" autocomplete="off" enterkeyhint="go" value="${esc(ui.find)}">
    <div class="seg">${seg.map(([k, t]) => `<button data-filter="${k}" aria-pressed="${ui.filter === k}">${t}</button>`).join('')}${look.stamps ? `<button class="gridbtn" data-grid aria-pressed="${!!ui.grid}" aria-label="Show as stamps"><svg viewBox="0 0 24 24"><circle cx="7" cy="7" r="4"/><circle cx="17" cy="7" r="4"/><circle cx="7" cy="17" r="4"/><circle cx="17" cy="17" r="4"/></svg></button>` : ''}</div>
    ${finished()}<ul id="hutlist" class="${look.stamps && ui.grid ? 'stamps' : ''}">${hutListInner()}</ul>`;
}
/** The Explore tab: everything there is to look into, away from the lists that are used the most. */
function exploreView() {
  const lines = look.lines ? '<button class="lines" data-print><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M1 8h9l5-5 4 4 5-6 6 7h17M1 15h6l6-6 5 5 6-8 7 7 4-2 3 4h9M1 22h9l5-5 5 4 7-9 6 8 4-3 3 5h7"/></svg><span>This area in lines</span></button>' : '';
  const group = (title, ...tiles) => (tiles.some(Boolean) ? `<h3>${title}</h3><div class="tiles">${tiles.join('')}</div>` : '');
  return group('Places to go', walks.button(), falls.button(), dips.button(), bridges.button(), trout.button(), caves.button(), coast.button(), relics.button(), trees.button(), lost.button(), wrecks.button(), mystery.button())
    + group('Your record', badgeButton(), yearButton(), walkedButton(), araroa.button())
    + group('Nature and history', explorers.button(), birds.button(), plants.button(), rocks.button(), korero.button(), iceAge.button(), namesButton(), strange.button(), lines);
}
/** DOC's list of what a hut has, as a sentence. */
function whatIsThere(has) {
  const words = has.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean).map((x) => ({ 'toilets - non-flush': 'toilets', 'toilets - flush': 'flush toilets', 'water from tap - not treated': 'untreated tap water', 'water from tap - treated': 'treated tap water', 'water boil before use': 'boil the water', cooking: 'cookers' }[x] ?? x));
  const text = [...words.filter((x) => x !== 'boil the water')].join(', ');
  return `${text[0].toUpperCase()}${text.slice(1)}.${words.includes('boil the water') ? ' Boil the water before use.' : ''}`;
}
const SHAPE = { good: 'Good', fair: 'Fair', rough: 'Rough' };
function hutView(h) {
  const v = state.visits[h.id];
  const through = state.plans.filter((p) => planHuts(p, nearHuts(p.region)).some((x) => x.hut === h)), plans = notDone(through), done = through.filter((p) => p.done);
  const tramps = state.tramps.filter((t) => visitsOf(t).some((x) => x.hut === h));
  const sky = look.skyline ? '<section id="skyline"><h3>The view from here</h3><div class="view"></div><small>Drawing the view…</small></section>' : '', stand = look.around ? '<button class="alt" data-around>Look around from here</button>' : '';
  return `<button class="back" data-back>All huts</button><h2>${esc(h.name)}</h2>
    <div class="figs"><div><b>${metres(h.alt)}</b><span>altitude</span></div>${h.bunks ? `<div><b>${h.bunks}</b><span>bunks</span></div>` : ''}${h.type ? `<div><b>${esc(h.type[0].toUpperCase() + h.type.slice(1))}</b><span>type</span></div>` : ''}</div>
    ${h.closed ? `<p class="access"><b>Closed, on DOC's list of ${CLOSED_AT}.</b> Check its page before you go.</p>` : ''}
    ${look.stamps ? `<div class="onestamp${v ? '' : ' todo'}" id="v-stamp">${stamp(h, { bagged: !!v, date: v?.date ?? '' })}</div>` : ''}
    ${v ? `<label for="v-date">Date bagged</label><input type="date" id="v-date" value="${v.date}">
      ${visitsView(h)}
      <label for="v-note">Notes</label><textarea id="v-note" placeholder="Weather, who was in, how the walk was">${esc(v.note)}</textarea>
      <label for="v-company">Who with</label><input id="v-company" value="${esc(v.company)}">
      <label id="v-cond">What shape was the hut in?</label><div class="seg" role="group" aria-labelledby="v-cond">${CONDITIONS.map((c) => `<button data-condition="${c}" aria-pressed="${v.condition === c}">${SHAPE[c]}</button>`).join('')}</div>
      <button class="alt" data-bag="${h.id}">Not bagged after all</button>`
    : `<button class="go" data-bag="${h.id}">Bag this hut</button>`}
    <div class="pick"><button class="alt" data-planto="${h.id}">Plan a tramp here</button><button class="alt" data-wxhere="${h.id}">Weather here</button></div>
    ${alerts.atHut(h)}${pins.atHut(h)}
    ${research.atHut(h)}
    ${ends.hutSection(h)}${guided.atHut(h)}${footprints.atHut(h)}
    ${signalAtHut(h)}
    ${look.histories ? hutHistory(h, esc) : ''}${thenNow.section(h)}${look.reports ? tripReports(h, esc) : ''}
    ${tides.atHut(h)}${korero.atHut(h)}${names.atHut(h)}${falls.atHut(h)}${rocks.atHut(h)}${iceAge.atHut(h)}${dips.atHut(h)}${bridges.atHut(h)}${trout.atHut(h)}${caves.atHut(h)}${coast.atHut(h)}${relics.atHut(h)}${trees.atHut(h)}${lost.atHut(h)}${wrecks.atHut(h)}${strange.atHut(h)}
    ${h.has || h.link ? `<h3>At the hut</h3>${h.has ? `<p>${esc(whatIsThere(h.has))}</p>` : ''}${h.link ? `<p><a href="https://www.doc.govt.nz/link/${h.link}.aspx" target="_blank" rel="noopener">DOC's page for this hut</a> has bookings, fees and alerts.</p>` : ''}` : ''}
    ${birds.atHut(h)}${plants.atHut(h)}${sky}${stand}${night.section(h)}
    ${album.hutPhotos(h)}
    ${plans.length ? `<h3>In your plans</h3>${plans.map(planCard).join('')}` : ''}
    ${tramps.length || done.length ? `<h3>Tramps through here</h3>${finishedCards(tramps, done)}` : ''}`;
}

// ---- Plans ---------------------------------------------------------------
const newHuts = (p) => planHuts(p, nearHuts(p.region)).filter((x) => !isBagged(x.hut.id));
/** The dot of a plan's colour on the maps, while they show them all. */
const planDot = (p) => { const tint = look.planned && plansToCome().find((x) => x.p.id === p.id)?.tint; return tint ? `<i class="plandot" style="--tint:${tint}"></i>` : ''; };
function planCard(p) {
  const t = planTotals(p), fresh = newHuts(p).length, past = hutsPassed(planLegs(p), nearHuts(p.region));
  const bits = [plural(p.days.length, 'day'), t.total && hrs(t.total), p.start ? when(p.start) : 'no date yet', fresh && plural(fresh, 'new hut')].filter(Boolean);
  return `<button class="trip" ${p.offer ? `data-givelook="${esc(p.offer)}"` : `data-plan="${esc(p.id)}"`}><strong>${planDot(p)}${esc(p.name || 'Untitled plan')}</strong><small>${p.offer ? `Sent by ${esc(p.sender)}. ` : ''}${esc(bits.join(', '))}</small>${past.length ? `<small class="onhuts">${past.length > 1 ? 'Huts' : 'Hut'}: ${esc(hutLine(past))}</small>` : ''}</button>`;
}
/** Parts of the site that are hidden, not removed. Set one to true to show it again. */
const FIND_NEXT = false; // Find my next trip
const FEWEST_TRIPS = false; // Finish an area: the fewest trips
const FOOD_AND_FUEL = false; // the Food and fuel page, and the weights on a gear list
const PLANS_FIRST = 4; // how many plans show before the rest are asked for
const tile = (to, icon, name, note = '') => `<button class="lines" ${to}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${name}${note ? `<small>${note}</small>` : ''}</span></button>`;
const PLANS_TO_SORT = 3; // how many plans an area has before there is a filter above them
/** What the plans of this area are filtered by. It is not kept, and another area starts with none. */
function planPick() {
  const pick = ui.planPick?.region === ui.region ? ui.planPick : {};
  return { pick, on: !!(pick.days || pick.walking || pick.only) };
}
function planFilter(mine, pick) {
  const long = [...new Set([...mine.map((p) => p.days.length), ...(pick.days ? [+pick.days] : [])])].sort((a, b) => a - b);
  const box = (key, label, any, list) => `<select data-planpick="${key}" aria-label="${label}"${pick[key] ? ' class="on"' : ''}><option value="">${any}</option>${list.map(([v, words]) => `<option value="${v}"${pick[key] === `${v}` ? ' selected' : ''}>${words}</option>`).join('')}</select>`;
  return `<div class="planpick">${box('days', 'Number of days', 'Any days', long.map((n) => [n, plural(n, 'day')]))}${box('walking', 'Walking time', 'Any hours', WALKING)}${box('only', 'Huts and dates', 'All plans', [['new', 'New huts'], ['dated', 'Date set'], ['undated', 'No date yet']])}</div>`;
}
function planList() {
  const mine = soonestFirst(notDone(state.plans).filter((p) => p.region === ui.region), isoDay(new Date())), n = alerts.count(ui.region);
  const { pick, on } = planPick(), some = on ? mine.filter((p) => picked(pick, { days: p.days.length, hours: planTotals(p).total, fresh: newHuts(p).length, dated: !!p.start })) : mine, shown = ui.allPlans || on ? some : some.slice(0, PLANS_FIRST);
  return `${give.inbox()}${today.button(state.plans)}${outNow()}<button class="go" data-newplan>Plan a tramp</button><div class="pick" style="margin-top:8px"><button class="alt" data-addend>Add a road end</button><button class="alt" data-addcamp>Add a campsite</button></div>
    <h3>Your plans</h3>${mine.length >= PLANS_TO_SORT || on ? planFilter(mine, pick) : ''}${on ? `<p class="picked" role="status">${some.length ? `${some.length} of ${plural(mine.length, 'plan')}` : 'No plans match.'} <button class="link inline" data-unpick>Show them all</button></p>` : ''}${shown.map(planCard).join('') || (on ? '' : '<p>No plans for this area yet. Start with a road end and add a leg for each hut.</p>')}${some.length > shown.length ? `<button class="alt" data-allplans>Show all ${mine.length} plans</button>` : ''}
    <h3>Before you go</h3><div class="tiles">
      ${tile('data-alerts', '<path d="M12 3.5 2.5 20h19zM12 10v4.5M12 17v.3"/>', 'DOC alerts', n ? `${n} here` : '')}
      ${tile('data-ready', '<path d="M8 8V5.5a4 4 0 0 1 8 0V8M5 21V11a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v10zM9 21v-6h6v6"/>', 'Get ready to go')}
      ${tile('data-ends', '<rect x="5" y="3" width="14" height="14" rx="2"/><path d="M10 13.5v-7h2.6a2 2 0 0 1 0 4H10M12 17v4"/>', 'Road ends')}
      ${tile('data-camps', '<path d="M12 5 3 20h18zM12 5l-1.5-2M12 5l1.5-2M12 13l-4 7M12 13l4 7"/>', 'Campsites')}
      ${tile('data-tides', '<path d="M12 3v8M9 8l3 3 3-3M3 16q2.2-2 4.5 0t4.5 0 4.5 0 4.5 0M3 20.5q2.2-2 4.5 0t4.5 0 4.5 0 4.5 0"/>', 'Tide times')}
      ${tile('data-signal', '<path d="M5 20v-4M10 20v-8M15 20V8M20 20V4"/>', 'Phone signal')}
      ${tile('data-steep', '<path d="M2.5 20.5h19L15 4.5zM8 20.5 11 14l3 2.5 3-2"/>', 'Steepness')}
      ${tile('data-land', '<path d="M3 20V7M21 20V7M3 10h18M3 15h18M8 10v5M16 10v5"/>', 'Access land')}
      ${tile('data-hunt', '<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>', 'Hunting areas')}
      ${tile('data-research', '<path d="M5 3h11l3 3v15H5zM8.5 9h7M8.5 13h7M8.5 17h4"/>', 'Research notes')}
    </div>
    <h3>Where to next?</h3><div class="pick"><button class="alt" data-where>Where this weekend?</button><button class="alt" data-walks>Day walks</button></div>${FEWEST_TRIPS ? `<button class="alt" data-finish>Finish ${esc(areaName(ui.region))}: the fewest trips</button>` : ''}${FIND_NEXT ? '<button class="alt" data-next>Find my next trip</button>' : ''}
    ${guided.button(ui.region)}${footprints.button(ui.region)}`;
}
// ---- Next trip and pace ----------------------------------------------------
/** How long this person takes against the guide hours, from their own recorded tramps. Null until there is one. */
function myPace() {
  let mine = 0, guide = 0;
  for (const t of state.tramps) {
    const { m } = facts(t), hours = m.moving.at(-1) / 3600;
    if (hours < 1) continue;
    mine += hours;
    guide += walkHours('track', m.km.at(-1), m.climb.at(-1), 0);
  }
  return guide ? Math.min(2, Math.max(0.5, mine / guide)) : null;
}
const UNOFFICIAL = (km) => `${km.toFixed(1)} km is unofficial and not on the Topo50 map`;
const trip = { nights: 1, dayHours: 7, found: [] };
function nextView() {
  const net = networks[ui.region], pace = myPace();
  if (!net) return '<button class="back" data-back>All plans</button><p>The tracks are still loading.</p>';
  trip.found = suggestTrips(net, { huts: nearHuts(ui.region).filter((h) => !isShut(h)), isBagged, nights: trip.nights, dayHours: trip.dayHours, pace: pace ?? 1 });
  const seg = (key, list) => `<div class="seg">${list.map(([v, t]) => `<button data-trip="${key},${v}" aria-pressed="${trip[key] === v}">${t}</button>`).join('')}</div>`;
  const name = (id) => byId(huts, id).name;
  const cards = trip.found.map((t, i) => `<button class="trip" data-take="${i}"><strong>${t.huts.map((id) => esc(name(id))).join(', ')}</strong>
    <small>${plural(t.huts.length, 'new hut')} from ${esc(startName(t))}. ${t.km.toFixed(0)} km, ${metres(t.up)} up, about ${hrs(roundHours(t.hours))}${t.days.length > 1 ? `: ${t.days.map((d) => hrs(roundHours(d.hours))).join(', then ')}` : ''}.${t.routeKm - t.unofficialKm > 0.5 ? ` ${(t.routeKm - t.unofficialKm).toFixed(0)} km is on routes, often unmarked.` : ''}${t.unofficialKm > 0.1 ? ` ${UNOFFICIAL(t.unofficialKm)}.` : ''}${carNote(startOf(t)) ? ` <b>${carNote(startOf(t))}.</b>` : ''}</small></button>`).join('');
  return `<button class="back" data-back>All plans</button><h2>Find my next trip</h2>
    <h3>Nights</h3>${seg('nights', [[0, 'Day trip'], [1, '1'], [2, '2'], [3, '3']])}
    <h3>Longest day</h3>${seg('dayHours', [[5, '5 h'], [7, '7 h'], [9, '9 h']])}
    <p><small>${pace ? `Times use your own pace, ${Math.abs(pace - 1) < 0.05 ? 'which matches the guide' : `${Math.round(Math.abs(pace - 1) * 100)}% ${pace < 1 ? 'faster' : 'slower'} than the guide`}.` : 'Times are for a fit party. Add a tramp from Garmin and they will use your own pace.'} They do not know about closed bridges, high rivers, weather, or road ends on private land, so check before you go.</small></p>
    <h3>Most new huts for the walking</h3>${cards || '<p>No trip fits. Try more nights or longer days.</p>'}`;
}
const startOf = (t, region = ui.region) => places.find((p) => p.region === region && !hutIds.has(p.id) && networks[region].places[p.id] === t.start);
const startName = (t, region) => startOf(t, region)?.name ?? 'the road end';
/** A suggested trip in the shape of a plan. */
function tripPlan(t, region = ui.region, start = '') {
  const road = startName(t, region), name = (id) => (id ? byId(huts, id).name : road);
  const days = t.days.length === 1
    ? [{ legs: legsVia(road, t.days[0].passes.map(name).concat(road), region) }]
    : t.days.map((d) => ({ legs: legsVia(name(d.from), [...d.passes.map(name).filter((n) => n !== name(d.to)), name(d.to)], region) }));
  return { id: newId(), name: t.huts.map((id) => byId(huts, id).name.replace(/ (Hut|Bivvy)$/, '')).join(', '), region, start, notes: '', days };
}
/** Shows a suggested trip on the map and in the panel. It becomes a plan only when it is saved. */
function takeTrip(t, start = '') {
  const p = tripPlan(t, ui.region, start);
  go({ peek: p, from: ui.open }, 'plan');
  show('frame', planLines(p).flatMap((x) => x.way?.parts.flatMap((q) => q.points) ?? [[x.from.lat, x.from.lon], [x.to.lat, x.to.lon]]));
}
function peekView(p) {
  const t = planTotals(p), end = planEnds(p);
  const days = p.days.map((d, i) => `<div class="pday"><div class="dayhead"><h3>Day ${i + 1}</h3><b>${t.days[i] ? hrs(t.days[i]) : ''}</b></div><small class="waysum">${esc(dayFacts(p, i))}</small><small class="waysum warned">${dusk(p, i, t.days[i])}</small>
    <ol class="peek">${d.legs.length ? `<li>${esc(d.legs[0].from)}</li>` : ''}${d.legs.map((l) => `<li>${esc(l.to)}<small>${wayNote(l, p.region)}</small></li>`).join('')}</ol></div>`).join('');
  const { offer, sender } = ui.open; // someone else's plan, not one the site suggests
  return `<button class="back" data-unpeek>${offer ? 'All plans' : 'Other trips'}</button><h2>${esc(p.name || 'Untitled plan')}</h2>
    ${offer ? `<p>${esc(sender)} has sent you this plan.${p.start ? ` It starts on ${esc(when(p.start))}.` : ''} Add it to get your own copy to change.</p>` : ''}${planSummary(p)}${careful.onPlan(p, false)}${alertsOn(p)}${tides.onPlan(p)}${pinsOn(p)}${days}${end}${offer && p.notes ? `<h3>Notes</h3><p style="white-space:pre-line">${esc(p.notes)}</p>` : ''}
    ${offer ? `<button class="go" data-giveadd="${esc(offer)}">Add to my plans</button><button class="alt" data-giveno="${esc(offer)}">No thanks</button>` : `<button class="go" data-keeptrip>Save as a plan</button><button class="alt" data-unpeek>Not this one</button>`}`;
}
function keepTrip() {
  const p = ui.open.peek;
  state.plans.unshift(p);
  keep(); go({ plan: p }, 'plan');
  toast('Plan saved', 'Change the stops, times and first day here.');
}
function legsVia(from, stops, region) {
  return stops.map((to) => {
    const leg = { from, to, hours: '' }, way = wayOf(leg, region);
    if (way) leg.hours = roundHours(way.hours * (myPace() ?? 1));
    from = to;
    return leg;
  });
}

function planSummary(p) {
  const t = planTotals(p), fresh = newHuts(p), legs = p.days.flatMap((d) => d.legs), all = legTotal(legs, p.region), { note } = legWords(legs, p.region);
  const list = inRegion(p.region), had = list.filter((h) => isBagged(h.id)).length;
  const after = had + fresh.filter((x) => x.hut.region === p.region).length;
  return `<div class="figs">${all.ways ? `<div><b>${all.km.toFixed(1)} km</b><span>distance</span></div><div><b>${metres(all.up)}</b><span>climb</span></div><div><b>${metres(all.down)}</b><span>descent</span></div>` : ''}<div><b>${t.total ? hrs(t.total) : '0 h'}</b><span>walking</span></div><div><b>${fresh.length}</b><span>new hut${fresh.length === 1 ? '' : 's'}</span></div><div><b>${after} of ${list.length}</b><span>afterwards</span></div></div>${note ? `<p class="waysum">${esc(note)}</p>` : ''}${t.total ? '<small class="waysum">Hours are walking time only. Allow more for stops, heavy packs and rough or wet ground.</small>' : ''}${all.ways ? '<button class="alt flyplan" data-flyplan><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 19 9 7.5l4 6.5 2.5-4 6 9zM14 4.5h7M18 1.5l3 3-3 3"/></svg>Fly this plan</button>' : ''}`;
}
/** Says if a day of a plan would finish after dark. */
function dusk(p, i, hours) {
  const near = nearPlaces(p.region), spot = p.days[i].legs.flatMap((l) => [l.to, l.from]).map((n) => findPlace(n, near)).find(Boolean);
  return duskNote(hours, p.start && addDays(p.start, i), spot);
}
async function openAPlan(p) {
  if (p.region !== ui.region && REGIONS.some((r) => r.id === p.region)) await setRegion(p.region);
  go({ plan: p }, p.done ? 'tramps' : 'plan');
  const l = planLines(p).flatMap((x) => [x.from, x.to]); if (l.length) show('frame', l.map((x) => [x.lat, x.lon]));
}
let dating = ''; // the plan that is about to be given a date
/** The mark beside a stop of a plan: a hut, a tent, or a plain dot. */
function stopDot(name, region) {
  const at = findPlace(name, nearHuts(region)) ?? findPlace(name, campsOn(region));
  return !at ? '<i></i>' : at.camp ? TENT : HUT(isBagged(at.id));
}
/** A plan marked completed: what was done, to read rather than change. */
function doneView(p) {
  const t = planTotals(p), legs = p.days.flatMap((d) => d.legs), all = legTotal(legs, p.region), { note } = legWords(legs, p.region), stops = planHuts(p, nearHuts(p.region)).length;
  const days = p.days.map((d, i) => `<div class="pday"><div class="dayhead"><h3>Day ${i + 1}${p.start ? `<small> ${esc(when(addDays(p.start, i)))}</small>` : ''}</h3><b>${t.days[i] ? hrs(t.days[i]) : ''}</b></div><small class="waysum">${esc(dayFacts(p, i))}</small>
    <ol class="peek">${d.legs.length ? `<li>${esc(d.legs[0].from)}</li>` : ''}${d.legs.map((l) => `<li>${esc(l.to)}</li>`).join('')}</ol></div>`).join('');
  return `<button class="back" data-back>All tramps</button><h2>${esc(p.name || 'Untitled plan')}</h2><small>${esc(`Completed plan, ${doneWhen(p)}`)}</small>${outNow()}
    <div class="figs">${all.ways ? `<div><b>${all.km.toFixed(1)} km</b><span>distance</span></div><div><b>${metres(all.up)}</b><span>climb</span></div><div><b>${metres(all.down)}</b><span>descent</span></div>` : ''}<div><b>${t.total ? hrs(t.total) : '0 h'}</b><span>planned walking</span></div><div><b>${stops}</b><span>hut${stops === 1 ? '' : 's'}</span></div></div>${note ? `<p class="waysum">${esc(note)}</p>` : ''}
    ${all.ways ? '<button class="alt flyplan" data-flyplan>Fly this tramp</button>' : ''}
    <p><small>Distances and hours are from the plan, not a recording.</small></p>
    ${days}
    <label for="p-notes">Notes</label><textarea id="p-notes" placeholder="How it went">${esc(p.notes)}</textarea>
    <button class="alt" data-undoneplan>Move back to my plans</button>
    <button class="link danger" data-delplan>Delete this tramp</button>`;
}
function planView(p) {
  if (p.done) return doneView(p);
  const t = planTotals(p), dated = !!p.start || dating === p.id;
  const stop = (i, j, k, l) => {
    return `<span class="dot">${stopDot(l[k], p.region)}</span><input list="places" data-leg="${i},${j},${k}" aria-label="${k === 'to' ? 'To' : 'From'}" placeholder="${k === 'to' ? 'Next stop' : 'Start from'}" value="${esc(l[k])}">`;
  };
  const days = p.days.map((d, i) => `<div class="day"><div class="dayhead"><h3>Day ${i + 1}${p.start ? `<small> ${esc(when(addDays(p.start, i)))}</small>` : ''}</h3><b data-daytotal="${i}">${t.days[i] ? hrs(t.days[i]) : ''}</b></div><small class="waysum" data-dayway="${i}">${esc(dayFacts(p, i))}</small><small class="waysum warned" data-daydusk="${i}">${dusk(p, i, t.days[i])}</small>
    <div class="stops">${d.legs.length ? `<div class="stop">${stop(i, 0, 'from', d.legs[0])}</div>` : ''}
    ${d.legs.map((l, j) => `<div class="stop">${stop(i, j, 'to', l)}<input type="number" inputmode="decimal" min="0" max="24" step="0.25" data-leg="${i},${j},hours" aria-label="Hours" placeholder="hrs" value="${esc(l.hours)}"><button class="x" data-dropleg="${i},${j}" aria-label="Remove this stop">×</button><small class="way" data-way="${i},${j}">${wayNote(l, p.region)}</small>${tracksOf(l, p.region).map((x, k) => `<div class="along"><span>${x ? `${esc(x.name)}, ${x.heading}` : "A track that is no longer on the map"}</span>${x ? `<button class="alt" data-turntrack="${i},${j},${k}">Turn round</button>` : ''}<button class="x" data-droptrack="${i},${j},${k}" aria-label="Go without this track">×</button></div>`).join('')}</div>`).join('')}</div>
    <button class="link" data-addleg="${i}">Add a stop</button>${i || findPlace(d.legs[0]?.from, nearPlaces(p.region)) ? '' : ownEnds.startLink()}${findPlace(d.legs.at(-1)?.to, nearPlaces(p.region)) ? '' : ownEnds.stopLink(i)}${night.planLink(p, i, nearHuts(p.region))}</div>`).join('');
  return `<button class="back" data-back>All plans</button>
    <label for="p-name" style="margin-top:0">Name</label><input id="p-name" value="${esc(p.name)}" placeholder="Where are you off to?">
    <span class="flabel" id="p-when">First day</span><div class="seg" role="group" aria-labelledby="p-when"><button data-nodate aria-pressed="${!dated}">No date yet</button><button data-setdate aria-pressed="${dated}">Pick a date</button></div>
    ${dated ? `<input type="date" id="p-start" aria-labelledby="p-when" value="${p.start}">` : ''}
    <div id="p-sum">${planSummary(p)}</div>
    <nav class="jump" aria-label="On this page"><button data-jump="p-days">Days</button><button data-jump="p-pins">On the way</button><button data-jump="p-ready">Get ready</button></nav>
    <div id="p-warn">${warnPlan(p)}</div><div id="p-days"><button class="${isBlank(p) ? 'go' : 'alt'}" data-pickstops>Pick stops on the map</button>${days}</div>
    <button class="alt" data-addday>Add a day</button>
    <div id="p-pins">${alongPlan(p)}</div>${planCamps(p)}${planEnds(p)}
    <label for="p-notes">Notes</label><textarea id="p-notes" placeholder="Transport, weather needs, ways out">${esc(p.notes)}</textarea>
    <h3 id="p-ready">Get ready</h3><div class="tiles">
      ${tile('data-gocheck', '<path d="M4 13l5 5L20 6"/>', 'Go or no-go', check.summary(p).replace(/^: /, '') || 'Weather and rivers')}
      ${tile('data-ready', '<path d="M12 3v12M7 10.5l5 5 5-5M4 20.5h16"/>', 'Get ready to go', 'Forecast and maps')}
      ${tile('data-gear', '<path d="M8 8V5.5a4 4 0 0 1 8 0V8M5 21V11a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v10zM9 21v-6h6v6"/>', 'Gear list', p.gear?.length ? `${p.gear.filter((g) => g.packed).length} of ${p.gear.length} packed` : '')}
      ${tile('data-home', '<path d="M12 4 3 11.5h3V20h12v-8.5h3zM10 20v-5h4v5"/>', 'Someone at home', homeNote(p).replace(/^: (.)/, (_, c) => c.toUpperCase()))}
      ${tile('data-give', '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6.5 6.5-6.5s6.5 2.5 6.5 6.5M18.5 7v7M15 10.5h7"/>', 'Share this plan', give.note(p))}
      ${tile('data-sheet', '<path d="M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z"/>', 'Trip sheet', 'To print')}
      ${tile('data-papermaps', '<path d="M3 6l6-2.5 6 2.5 6-2.5V18l-6 2.5L9 18l-6 2.5zM9 3.5V18M15 6v14.5"/>', 'Paper maps', 'A4 topo pages')}
      ${tile('data-watch', '<circle cx="12" cy="12" r="5.5"/><path d="M9 7l.7-4h4.6L15 7M9 17l.7 4h4.6L15 17M12 9.5V12l1.5 1"/>', 'Send to your watch')}
      ${tile(`data-today="${esc(p.id)}"`, '<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>', 'Today page', 'While you walk')}
      ${FOOD_AND_FUEL ? tile('data-food', '<path d="M4 11h16l-1.5 9h-13zM8 11c0-5 8-5 8 0"/>', 'Food and fuel', p.load ? plural(p.load.people, 'person').replace('persons', 'people') : '') : ''}
    </div>
    <div style="height:14px"></div>
    <button class="go" data-doneplan>Plan completed</button>
    <p><small>Bags its huts and moves it to your finished tramps, on the Tramps tab.</small></p>
    <button class="link danger" data-delplan>Delete this plan</button>`;
}
// ---- Go or no-go ---------------------------------------------------------
const check = createCheck({
  esc, plural, when, metres, hrs, addDays, isoDay, huts, networks, need, isBagged, planLines, planLegs, inRegion,
  hutOf: (id) => byId(huts, id), isShut, alerts: () => alerts, tidesOn: (p) => tides.onPlan(p), carefulOn: (p) => careful.onPlan(p), redraw: () => { if (ui.open?.check) draw(); },
});
const openPlan = () => ui.open?.plan ?? ui.open?.today ?? ui.open?.peek ?? ui.open?.gear ?? ui.open?.load ?? ui.open?.sheet ?? ui.open?.watch ?? ui.open?.paper ?? ui.open?.home ?? ui.open?.give ?? ui.open?.check ?? ui.open?.ready?.plan; // the plan behind the page that is showing

// ---- Where to next? --------------------------------------------------------
const finish = createFinish({ esc, plural, hrs, metres, carNote, huts, networks, near: nearHuts, isBagged, isShut, pace: myPace, areaName, startName, startOf, tripPlan, planLines, closed: CLOSED_AT });
const where = createWhere({
  esc, plural, hrs, isoDay, badge, links: check.links, hutOf: (id) => byId(huts, id), networks, need, inRegion, isBagged, isShut, pace: myPace, startName, startOf, carNote, trip,
  redraw: () => { if (ui.open?.where) redrawHere(); },
});
/** Draws the page again without moving what is being read, or losing the keyboard's place. */
function redrawHere() {
  const at = $('body').scrollTop, across = $('body').querySelector('.cols')?.scrollLeft ?? 0, held = document.activeElement?.closest('#body button')?.dataset, key = held && Object.keys(held)[0];
  draw();
  $('body').scrollTop = at;
  if ($('body').querySelector('.cols')) $('body').querySelector('.cols').scrollLeft = across;
  if (key) $('body').querySelector(`[data-${key}="${held[key]}"]`)?.focus({ preventScroll: true });
}

// ---- Weather ---------------------------------------------------------------
let forecastFor = null; // the range whose forecast has been asked for since the tab was opened
const forecast = createForecast({
  esc, metres, huts, badge, links: check.links,
  redraw: () => { if (!ui.open && ui.tab === 'weather') { const at = $('body').scrollTop; draw(); $('body').scrollTop = at; } },
});
/** A notification was pressed with the site closed. */
function openOffer() {
  const id = location.hash.slice(7);
  history.replaceState(history.state, '', location.pathname);
  go(null, 'plan');
  if (account.email) give.want(id); else { go({ settings: 'account' }); toast('Sign in to see the plan', 'Use the Google address it was sent to.'); }
}
const atAddress = () => { if (location.hash === '#weather') go(null, 'weather'); if (location.hash === '#emergency') openSos(); if (location.hash.startsWith('#offer=')) openOffer(); if (location.hash === '#tour') { history.replaceState(history.state, '', location.pathname); setTimeout(startTour); } }; // so the tab can have its own icon on a home screen

// ---- Getting ready to go ---------------------------------------------------
const soon = () => { // plans with a day still to come that the forecast reaches
  const today = isoDay(new Date()), last = addDays(today, DAYS_AHEAD - 1);
  const due = notDone(state.plans).filter((p) => p.start && p.start <= last && addDays(p.start, p.days.length - 1) >= today && REGIONS.some((r) => r.id === p.region));
  for (const p of due) if (!networks[p.region]) need(p.region).catch(() => {}); // some road ends are only known once the tracks are here
  return due.filter((p) => planLines(p).length);
};
const photoIds = () => state.photos.map((p) => p.id);
const ready = createReady({
  esc, plans: soon, check, getAlerts: async (force) => { await alerts.load(force); if (force && !isFresh((await aheadTimes()).alerts)) throw new Error('alerts'); }, packs: () => packs, sync: async () => { if (account.email) { await syncNow(); if (account.status !== 'ok') throw new Error('sync'); } },
  saveTopo: async (onProgress) => { await saveTopo(onProgress, false, keptMaps); if (!packs || saveTrouble) throw new Error('topo'); autoTopo(); },
  record() {
    const n = account.email ? unsent() : 0;
    return { ok: !!account.email && !n && account.status !== 'error', name: 'Your huts, plans and tramps', say: !account.email ? 'On this device only. Sign in from Settings to keep a copy online.' : n ? `On this device. ${plural(n, 'change')} will be sent when you are online.` : 'On this device, and copied online' };
  },
  photos: () => notHere(photoIds()).catch(() => []),
  savePhotos: async () => { for (const id of await notHere(photoIds())) { await thumbUrl(id); if (!await fullPicture(id)) throw new Error(id); } },
  redraw: () => { if (ui.open?.ready) draw(); },
});
const readyView = () => ready.view(ui.open.ready.plan ? '<button class="back" data-toplan>Back to the plan</button>' : '<button class="back" data-back>Done</button>');

// ---- Emergency guide -------------------------------------------------------
const sos = createSos({ esc, huts, toast, isOpen: () => !!ui.open?.sos, last: () => gps.here, saving: () => low.on });
function openSos(page = 'first') {
  const from = ui.open?.sos ? ui.open.from : ui.open;
  go({ sos: page, from });
  if (innerWidth <= 760) snap(stops()[2]);
}
setInterval(sos.tick, 30000);
document.addEventListener('visibilitychange', sos.shown);

// ---- Gear list and trip sheet ---------------------------------------------
const food = createFood({
  esc, plural, metres, plans: () => state.plans,
  legsOn: (p) => p.days.map((d) => d.legs.filter((l) => l.to || +l.hours).map((l) => { const w = wayOf(l, p.region); return { km: w?.km, up: w?.up, hours: +l.hours || 0 }; })),
});
function gearView(p) {
  const n = p.gear.filter((g) => g.packed).length;
  return `<button class="back" data-toplan>Back to the plan</button><h2>Gear list</h2><p role="status">${n === p.gear.length && n ? 'All packed.' : `${n} of ${p.gear.length} packed`}</p>${FOOD_AND_FUEL ? `<p id="gearload">${food.line(p)}</p><button class="alt" data-food>Food and fuel</button>` : ''}
    <ul class="gear">${p.gear.map((g, i) => `<li><button data-pack="${i}" role="checkbox" aria-checked="${g.packed}"><i></i><span>${esc(g.name)}</span></button>${FOOD_AND_FUEL ? food.cell(p, g, i) : '<span></span>'}<button class="x" data-dropgear="${i}" aria-label="Remove ${esc(g.name)}">×</button></li>`).join('')}</ul>
    <form id="gearadd"><input id="gearname" aria-label="Something else to pack" placeholder="Something else to pack" maxlength="100" autocomplete="off"><button class="alt">Add</button></form>
    <p><small>Your next plan starts from this list. This is a starting point, so change it to suit the trip and the season${FOOD_AND_FUEL ? '. The weights are typical ones, so put in your own, and remove anything someone else is carrying. Things you wear count as 0.' : ', and remove anything someone else is carrying.'}</small></p>
    <button class="link" data-unpack>Untick everything</button>`;
}
function sheetFacts(p) {
  const near = nearPlaces(p.region), stops = new Map(), lines = [];
  for (const l of planLines(p)) {
    for (const s of [l.from, l.to]) stops.set(s.id ?? s.name, { lat: s.lat, lon: s.lon, name: s.name, hut: hutIds.has(s.id) });
    if (l.way) lines.push(...l.way.parts); else lines.push({ points: [[l.from.lat, l.from.lon], [l.to.lat, l.to.lon]], formed: false, straight: true });
  }
  const days = p.days.map((d, i) => {
    const legs = d.legs.filter((l) => l.from || l.to), found = legs.map((l) => wayOf(l, p.region)), last = legs.at(-1)?.to ?? '', end = findPlace(last, nearHuts(p.region)) ?? findPlace(last, campsOn(p.region));
    const { way, time, note } = legWords(legs, p.region), unofficial = found.reduce((s, w) => s + (w?.unofficialKm ?? 0), 0);
    return {
      title: `Day ${i + 1}${p.start ? `, ${new Date(`${addDays(p.start, i)}T12:00`).toLocaleDateString('en-NZ', { weekday: 'long', day: 'numeric', month: 'long' })}` : ''}`,
      way: legs.length ? [legs[0].from, ...legs.map((l) => l.to)].filter(Boolean).join(', then ') : 'Rest day',
      facts: inOneLine({ way: [way, unofficial > 0.1 && UNOFFICIAL(unofficial)].filter(Boolean).join(', '), time, note }),
      end: i < p.days.length - 1 && end ? { id: end.id, name: end.name, alt: end.alt } : null,
      night: i < p.days.length - 1 && end ? `Night at ${end.name}, ${metres(end.alt)}${end.bunks ? `, ${plural(end.bunks, 'bunk')}` : ''}` : '',
    };
  });
  const notes = metOn(p).map(pins.words), warnings = alerts.onPlan(planLegs(p)).map(alerts.words);
  const dates = p.start ? (p.days.length > 1 ? `${when(p.start)} to ${when(addDays(p.start, p.days.length - 1))}` : when(p.start)) : '';
  return { plan: p, name: p.name, dates, days, checks: careful.words(p), total: legWords(p.days.flatMap((d) => d.legs), p.region), pins: notes, warnings, tides: tides.words(p), turns: guided.words(planLegs(p), p.days.length), lines, stops: [...stops.values()].filter((s) => near.some((x) => x.name === s.name)), unofficial: lines.some((l) => l.unofficial), map: wayMap(lines, [...stops.values()].filter((s) => near.some((x) => x.name === s.name)), esc) };
}
const range = (p) => REGIONS.find((r) => r.id === p.region)?.long ?? '';
function paper(p) {
  const f = sheetFacts(p), row = (t, v) => (v ? `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>` : '');
  return `<h1>${esc(p.name || 'Tramping trip')}</h1><p class="sub">${esc([range(p), f.dates].filter(Boolean).join(', '))}</p>
    ${p.overdue || p.alarm ? `<p class="alarm">Not heard from us by <b>${esc(p.overdue || tellTime(p.alarm))}</b>? Call <b>111</b> and ask for the Police.</p>` : ''}
    ${f.map}
    ${f.days.length > 1 && inOneLine(f.total) ? `<section><h2>Whole trip</h2><p><b>${esc(inOneLine({ ...f.total, note: '' }))}</b></p>${f.total.note ? `<p>${esc(f.total.note)}</p>` : ''}</section>` : ''}
    ${f.days.map((d) => `<section><h2>${esc(d.title)}</h2><p><b>${esc(d.way)}</b></p>${d.facts ? `<p>${esc(d.facts)}</p>` : ''}${d.night ? `<p>${esc(d.night)}</p>` : ''}</section>`).join('')}
    ${f.checks.length ? `<section><h2>Check these parts very carefully</h2>${f.checks.map((t) => `<p>${esc(t)}</p>`).join('')}</section>` : ''}
    ${f.turns.length ? `<section><h2>Going against a guided route</h2>${f.turns.map((t) => `<p>${esc(t)}</p>`).join('')}</section>` : ''}
    ${f.warnings.length ? `<section><h2>DOC alerts for this trip</h2>${f.warnings.map((t) => `<p>${esc(t)}</p>`).join('')}</section>` : ''}
    ${f.tides.length ? `<section><h2>Tides on this trip</h2>${f.tides.map((t) => `<p>${esc(t)}</p>`).join('')}<p>Tide predictions: LINZ. Not official tide tables.</p></section>` : ''}
    ${f.pins.length ? `<section><h2>Track notes on the way</h2>${f.pins.map((t) => `<p>${esc(t)}</p>`).join('')}</section>` : ''}
    <dl>${row('Who is going', p.party)}${row('Our phones and beacon', p.contact)}${row('Car and where it is parked', p.car)}${row('Notes, ways out and other plans', p.notes)}</dl>
    <p class="fine">Tracks: LINZ and Department of Conservation, CC BY 4.0${f.unofficial ? ', and © OpenStreetMap contributors, ODbL' : ''}. Huts: Department of Conservation, CC BY 4.0. Dashed lines are rougher routes, or legs with no mapped track.${f.unofficial ? ' Dotted lines are unofficial routes that are not on the Topo50 map, from OpenStreetMap, NZ Route Guides, LINZ\'s 1999 maps, James2\'s own GPS recordings or files added to this site.' : ''}</p>`;
}
function sheetView(p) {
  const box = (k, label, hint) => `<label for="s-${k}">${label}</label><textarea class="short" id="s-${k}" data-sheetfield="${k}" placeholder="${hint}">${esc(p[k])}</textarea>`;
  return `<button class="back" data-toplan>Back to the plan</button><h2>Trip sheet</h2><p>Leave this with someone who will notice if you are late.</p>
    ${box('party', 'Who is going', 'Names, ages, anything a rescuer should know')}${box('contact', 'Your phones and beacon', 'Phone numbers, beacon number')}${box('car', 'Car and where it is parked', 'Plate, colour, road end')}
    <label for="s-overdue">Raise the alarm if not heard from by</label><input id="s-overdue" data-sheetfield="overdue" value="${esc(p.overdue)}" placeholder="${esc(tellTime(p.alarm) || 'Sunday 27 December, 8 pm')}">
    <div class="pick" style="margin-top:18px"><button class="alt" data-sharesheet>${navigator.share ? 'Send it' : 'Copy as text'}</button><button class="go" data-printsheet>Print or save PDF</button></div>
    <div class="paper" id="paper">${paper(p)}</div>`;
}
async function shareSheet(p) {
  const text = sheetText(sheetFacts({ ...p, overdue: p.overdue || tellTime(p.alarm) }));
  try {
    if (navigator.share) await navigator.share({ title: p.name || 'Tramping trip', text });
    else { await navigator.clipboard.writeText(text); toast('Copied', 'Paste it into an email or message.'); }
  } catch (e) { if (e.name !== 'AbortError') toast('Not sent', 'Use Print or save PDF instead.'); }
}
async function copyAsk(h) {
  const text = research.prompt(h);
  try { await navigator.clipboard.writeText(text); toast('Prompt copied', 'Paste it into your chat with Claude.'); }
  catch { // the browser would not let us copy, so show it to be copied by hand
    $('askhint').innerHTML = `<label for="asktext">Copy this and paste it to Claude</label><textarea id="asktext" readonly>${esc(text)}</textarea>`;
    $('asktext').select();
  }
}
function printSheet(p) {
  $('print').innerHTML = paper(p);
  const title = document.title;
  document.title = `${p.name || 'Trip'} trip sheet`; // the name a saved PDF gets
  addEventListener('afterprint', () => { document.title = title; }, { once: true });
  print();
}

// ---- Paper maps ------------------------------------------------------------
/** Prints whole A4 pages, right to the paper's edge. */
function printPages(html, name) {
  const title = document.title, whole = Object.assign(document.createElement('style'), { textContent: '@page{size:A4 portrait;margin:0}' });
  $('print').className = '';
  $('print').innerHTML = html;
  document.head.append(whole);
  document.title = name; // the name a saved PDF gets
  addEventListener('afterprint', () => { document.title = title; $('print').innerHTML = ''; $('print').className = 'paper'; whole.remove(); }, { once: true });
  Promise.all([...$('print').querySelectorAll('img')].map((i) => i.decode().catch(() => {}))).then(() => print());
}
const paperMaps = createPaper({
  esc, plural, print: printPages, fileName: (s) => fileName(s),
  redraw: () => { if (ui.open?.paper) redrawHere(); },
  save: (blob, name) => { download(blob, name); toast('Maps saved', 'Open the PDF from your downloads to print it.'); },
  trip(p) {
    if (!networks[p.region]) return null;
    const f = sheetFacts(p), figures = inOneLine({ ...f.total, note: '' });
    return { region: p.region, name: p.name || 'Tramping trip', dates: f.dates, total: figures && f.total.note ? `${figures} (some parts not counted)` : figures,
      days: [...(f.days.length > 1 && figures ? [{ title: 'Whole trip', way: figures, facts: f.total.note }] : []), ...f.days.map(({ title, way, facts }) => ({ title, way, facts }))], lines: f.lines, stops: f.stops, unofficial: f.unofficial };
  },
  gaps: (p) => careful.brief(p) + courseGaps(courseFor(p), 'It is dotted on the map and only joins two places, so don\'t follow it on the ground'),
});

// ---- Someone at home -------------------------------------------------------
const share = createShare({ toast, redraw: () => { const at = $('body').scrollTop; if (!$('body').contains(document.activeElement) || document.activeElement.tagName === 'BUTTON') { draw(); $('body').scrollTop = at; } }, prepare: (kind) => (kind === 'trip' ? tripLink() : storyLink()) });
/** What the link for a plan shows. */
function tripData(p) {
  const f = sheetFacts(p), short = (l) => { const n = Math.max(1, Math.ceil(l.length / 400)); return l.filter((_, i) => i % n === 0 || i === l.length - 1).map((q) => [+q[0].toFixed(5), +q[1].toFixed(5)]); };
  return {
    name: p.name, region: p.region, start: p.start, due: p.due ?? '', alarm: p.alarm ?? '', party: p.party ?? '', contact: p.contact ?? '', car: p.car ?? '', notes: p.notes ?? '', total: inOneLine(f.total), checks: f.checks,
    days: f.days.map((d) => ({ way: d.way, facts: d.facts, hut: d.end })), stops: f.stops,
    lines: f.lines.map((l) => ({ kind: l.straight ? 'straight' : l.unofficial ? 'unofficial' : l.formed ? 'formed' : 'route', points: short(l.points) })),
  };
}
/** What still has to be filled in before a plan can be shared, or ''. */
function tripLacks(p) {
  if (!p.start) return 'Choose your first day at the top of this page.';
  if (!p.due || !p.alarm) return 'Set the time you are due out, and the time to call 111.';
  if (p.due.slice(0, 10) < addDays(p.start, p.days.length - 1)) return 'The time you are due out is before your last day.';
  if (p.alarm <= p.due) return 'The time to call for help has to be after the time you are due out.';
  return planLines(p).length ? '' : 'Go back to the plan and add your road end and huts.';
}
function homeNote(p) {
  const row = share.find('trip', p.id);
  return !row ? ': send them a link' : share.outAt(row) ? ': out safe' : ': link is on';
}
const tell = createTell({ people: () => state.people, newId, keep: () => keep(), toast });
const give = createGive({
  asMe, account, people: () => state.people, toast, plural, when,
  saveEmail: (email) => { if (!Object.values(state.people).some((x) => x.email.toLowerCase() === email)) { state.people[newId()] = { email, name: '' }; keep(); } },
  redraw: () => { if (look.planned) drawLines(); if (ui.open?.give || (!ui.open && ui.tab === 'plan') || ui.open?.settings === 'links') { if (document.activeElement?.id !== 'give-email') redrawHere(); } else if (ui.open?.plan && !$('body').contains(document.activeElement)) redrawHere(); },
  known: (id) => state.plans.some((p) => p.id === id) || !!state.sync?.[`plan/${id}`], // the second: added, then deleted
  area: (id) => (REGIONS.some((r) => r.id === id) ? areaName(id) : ''),
  add: (p) => { state.plans.unshift(p); keep(); openAPlan(p); },
  box: $('gift'), extra: () => notify.offer(),
  busy: () => document.hidden || Object.values(COVERS).some(([up]) => up()) || !!document.activeElement?.matches('input,textarea,select'),
  look: async (p, offer, sender) => { if (p.region !== ui.region) await setRegion(p.region); go({ peek: p, offer, sender }, 'plan'); show('frame', planLines(p).flatMap((x) => [[x.from.lat, x.from.lon], [x.to.lat, x.to.lon]])); },
  left: () => { if (ui.open?.offer || !ui.open) go(null, 'plan'); },
  picture: (id) => { const r = REGIONS.find((x) => x.id === id); return r && r.poster !== false ? `/art/posters/${id}.webp` : ''; },
});
const notify = createNotify({ asMe, account, toast, redraw: () => { if ($('notify')) $('notify').innerHTML = notify.view(); if ($('gift').open) $('gift').querySelector('[data-notify]')?.toggleAttribute('hidden', notify.isOn()); } });
$('gift').onclick = (e) => { const b = e.target.closest('button'); if (b?.dataset.notify) notify.turn(true); else if (b) give.press(b.dataset); };
navigator.serviceWorker?.addEventListener('message', ({ data }) => { if (data?.offer) give.want(data.offer); else if (data?.plans && !low.on) give.refresh(true); });
const PHONE = matchMedia('(pointer:coarse)').matches;
/** What still stops the email being written, and where on the page to put it right, or null. */
function homeStop(p) {
  const lacks = tripLacks(p);
  if (lacks) return { say: lacks, at: !p.start ? 'o-start' : !p.due ? 'o-due' : !p.alarm || p.alarm <= p.due ? 'o-alarm' : 'o-due' };
  return tell.to(p).length || tell.typing() ? null : { say: 'Add an email address above, or tick someone.', at: Object.keys(state.people).length ? 'tellbox' : 'tell-email' };
}
const freshLink = (p) => { const row = share.find('trip', p.id); return row && row.mark === markOf(tripData(p)) ? row : null; };
const mailTo = (p, row, app) => { const to = tell.to(p), words = letter(tripData(p), addressOf(row)); return app ? mailLink(to, words) : gmailLink(account.email, to, words); };
/** Opens the email, filled in, making the link first if there is none or the plan has changed. */
async function writeEmail(p, app) {
  if (tell.typing()) { if (!tell.add(p)) return; redrawHere(); }
  const stop = homeStop(p);
  if (stop) { const at = $(stop.at); toast('Not ready to send yet', stop.say); at?.scrollIntoView({ block: 'center' }); return at?.focus({ preventScroll: true }); }
  let row = freshLink(p);
  if (!row) {
    row = await share.make('trip');
    if (!row || ui.open?.home !== p) return;
    if (navigator.userActivation && !navigator.userActivation.isActive) return toast('The link is ready', 'Press the button once more to open the email.'); // the browser only opens things soon after a press
  }
  if (app) { location.href = mailTo(p, row, true); return; }
  const page = window.open(mailTo(p, row, false), '_blank');
  if (page) page.opener = null; else toast('The browser stopped the email opening', 'Press the button once more, or copy the link below.');
}
const homePaper = (p) => (tripLacks(p) ? '' : `<h3>What they will see</h3><div class="sharedpage">${homeHtml(tripData(p), { outAt: share.outAt(share.find('trip', p.id)) })}</div>`);
function homeLink(p) {
  const row = share.find('trip', p.id), stop = homeStop(p), ready = !tripLacks(p);
  return `${account.email ? `${stop ? `<p class="access" role="status"><b>Before you can send it:</b> ${stop.say}</p>` : ''}<button class="go" data-tellsend="${PHONE ? 'app' : ''}"${share.busy() ? ' disabled' : ''}>${share.busy() ? 'Making the link…' : 'Write the email'}</button>
    <p><small>${PHONE ? 'Opens your email app' : 'Opens a new email in your Gmail'} with everything filled in. Check it, then press send there.</small></p>${PHONE ? '' : '<button class="link" data-tellsend="app">Use another email app</button>'}` : ''}${ready || row || !account.email ? share.box('trip', p.id, tripData(p), true) : ''}`;
}
/** For the days of the trip: the button that tells them it ended well. */
function homeOut(p) {
  const row = share.find('trip', p.id), out = share.outAt(row);
  const walking = row && p.start <= nzTime().slice(0, 10);
  return `${!row ? '' : out ? `<div class="msg"><p><b>You said you were out safe</b>, ${esc(tellTime(nzTime(out)))}.</p></div><button class="link" data-notout>Not out yet after all</button>` : walking ? '<button class="go" data-imout>I\'m out safe</button>' : ''}`;
}
function homeView(p) {
  const box = (k, label, hint) => `<label for="o-${k}">${label}</label><textarea class="short" id="o-${k}" data-homefield="${k}" placeholder="${hint}">${esc(p[k])}</textarea>`;
  const time = (k, label) => `<label for="o-${k}">${label}</label><input type="datetime-local" id="o-${k}" data-homefield="${k}" value="${esc(p[k])}">`;
  return `<button class="back" data-toplan>Back to the plan</button><h2>Someone at home</h2><p>Email your plan to someone you trust. They get a private page with your way, your huts and when to worry.</p>
    ${homeOut(p)}<h3>When</h3><label for="o-start">First day</label><input type="date" id="o-start" value="${esc(p.start)}">${time('due', 'Due out by')}${time('alarm', 'If they have not heard by this time, they call 111')}
    <h3>What rescuers need</h3>${box('party', 'Who is going', 'Names, ages, anything a rescuer should know')}${box('contact', 'Your phones and beacon', 'Phone numbers, beacon number')}${box('car', 'Car and where it is parked', 'Plate, colour, road end')}
    <h3>Who to send it to</h3><div id="tellbox" tabindex="-1">${tell.view(p)}</div>
    <div id="homelink">${homeLink(p)}</div>
    <div id="homepage">${homePaper(p)}</div>`;
}
let homeDrawn = 0;
function drawHome(p) {
  clearTimeout(homeDrawn); // wait for a pause in the typing
  homeDrawn = setTimeout(() => { const c = $('homepage')?.querySelector('[data-way]'); if (c) drawWay(c, tripData(p)).catch(() => {}); }, 150);
}
async function tripLink() {
  const p = ui.open.home, lacks = tripLacks(p), stop = (say) => Object.assign(new Error('not ready'), { say });
  if (lacks) throw stop(lacks);
  await need(p.region).catch(() => { throw stop('The tracks for this area did not load, so the map would be wrong. Try again in a moment.'); });
  return { about: p.id, data: tripData(p), ends: tripEnds(p.alarm), note: 'Send it to your person at home, and ask them to open it before you go.' };
}
/** A reminder on the Plan tab while someone at home is watching a trip. */
function outNow(only = null) {
  const today = nzTime().slice(0, 10);
  return state.plans.filter((p) => p.start && p.start <= today && (!only || (p === only && addDays(p.start, p.days.length - 1) === today))).map((p) => ({ p, row: share.find('trip', p.id) })).filter(({ row }) => row && !share.outAt(row))
    .map(({ p }) => `<div class="msg"><p><b>${esc(p.name || 'Your trip')}</b><br>${stageOf({ start: p.start, due: p.due, alarm: p.alarm }, null) === 'out' ? `Due out by ${esc(tellTime(p.due))}.` : 'You are past the time you were due out.'}</p><button class="go" data-imout="${esc(p.id)}">I'm out safe</button></div>`).join('');
}

// ---- Tramp stories ---------------------------------------------------------
const taleOf = (t) => (t.story ??= { words: '', cover: '', ends: true, notes: true, company: false, pics: {} });
const storyData = (t) => storyOf(t, facts(t), album.onTramp(t), state.visits);
function storyView(t) {
  const s = { ends: true, notes: true, company: false, words: '', ...t.story }, all = album.onTramp(t), d = storyData(t);
  const flip = (k, name, say) => `<button class="switch" role="switch" aria-checked="${s[k]}" data-tale="${k}"><span>${name}<small>${say}</small></span><i></i></button>`;
  const shot = (p, what, on) => `<button ${what}="${p.id}" aria-pressed="${on}" aria-label="${esc(p.note || 'Photo')}"><img data-thumb="${p.id}" alt=""></button>`;
  return `<button class="back" data-totramp>Back to the tramp</button><h2>The story of ${esc(t.name || 'this tramp')}</h2>
    <label for="st-words">In your words</label><textarea id="st-words" placeholder="How it went, who you met, what you would tell a friend">${esc(s.words)}</textarea>
    <h3>Photos</h3>${all.length ? `<p>${d.photos.length} of ${all.length} are in. Tap one to add it or leave it out.</p><div class="shots">${all.map((p) => shot(p, 'data-talepic', inStory(t, p))).join('')}</div>` : '<p>No photos from this tramp on the site yet. Add some with the photo button beside the map, and those taken on the day turn up here.</p>'}
    ${d.photos.length > 1 ? `<h3>Front picture</h3><div class="shots">${d.photos.map((p) => shot(all.find((q) => q.id === p.id), 'data-talecover', p.id === d.cover)).join('')}</div>` : ''}
    <h3>What to include</h3>${flip('ends', 'Hide the start and finish', 'Leaves out at least 500 m of track at each end, and photos taken there, in case it is near home')}${flip('notes', 'Hut notes', 'What you wrote on the hut pages about this visit')}${flip('company', 'Who you were with', 'Names from the hut pages')}
    <p><small>Dates and distances are shown. Clock times, heart rate and the rest of your record never are.</small></p>
    <button class="go" data-read>Read it</button>
    <h3>Share it</h3>${share.box('story', t.id, d)}`;
}
async function storyLink() {
  const t = ui.open.story, d = storyData(t);
  await syncNow(); // the photos have to be online before a link can show them
  const left = d.photos.length ? await waiting(new Set(d.photos.map((p) => p.id))).catch(() => 0) : 0;
  return { about: t.id, data: d, ends: null, note: left ? `${plural(left, 'photo')} still to upload. They appear on the page once they are up.` : 'Read it through, then send it to whoever you like.' };
}
// ---- Reading and printing, full screen -------------------------------------
const reader = $('reader');
let reading = null;
async function openReader(html, stories, { title, book = null }) {
  const mine = reading = { title, stories, book, urls: [] };
  $('readerpage').innerHTML = '<p class="sh-wait" role="status">Getting your photos and maps ready…</p>';
  reader.showModal();
  const print = reader.querySelector('[data-printreader]');
  print.disabled = true;
  const pic = {}, shape = mine.shape = {};
  for (const p of stories.flatMap((d) => d.photos)) {
    const blob = await fullPicture(p.id);
    if (reading !== mine) return free(mine);
    if (blob) { pic[p.id] = URL.createObjectURL(blob); mine.urls.push(pic[p.id]); const i = new Image(); i.src = pic[p.id]; await i.decode().then(() => { shape[p.id] = i.width / i.height; }, () => {}); }
  }
  mine.pic = pic;
  $('readerpage').innerHTML = `<div class="${book ? 'pages' : 'sharedpage'}">${html(pic, shape)}</div>`;
  $('readerpage').scrollTop = 0;
  if (book) mine.urls.push(...await drawPages($('readerpage'), stories, book, () => reading === mine));
  else { const c = $('readerpage').querySelector('[data-way]'); if (c) await drawWay(c, mapOf(stories[0])).catch(() => {}); }
  if (reading !== mine) return free(mine);
  print.disabled = false;
}
const free = (r) => { for (const u of r?.urls ?? []) URL.revokeObjectURL(u); };
async function printReader() {
  const r = reading, title = document.title;
  $('print').className = '';
  if (r.book) $('print').innerHTML = $('readerpage').firstElementChild.innerHTML;
  else { $('print').innerHTML = storyPages(r.stories[0], r.pic, r.shape); r.urls.push(...await drawPages($('print'), r.stories, null)); }
  await Promise.all([...$('print').querySelectorAll('img')].map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); }));
  const whole = Object.assign(document.createElement('style'), { textContent: '@page{size:A4;margin:0}' }); // pictures run to the paper's edge
  document.head.append(whole);
  document.title = r.title; // the name a saved PDF gets
  addEventListener('afterprint', () => { document.title = title; $('print').innerHTML = ''; $('print').className = 'paper'; whole.remove(); }, { once: true });
  print();
}
/** A map or photo from the research notes, large enough to read, to be moved about with a finger. */
function openPicture(img) {
  reader.querySelector('[data-printreader]').hidden = true;
  $('readerpage').innerHTML = `<img class="large" src="${esc(img.getAttribute('src'))}" alt="${esc(img.alt)}">`;
  reader.showModal();
}
reader.addEventListener('click', (e) => { const d = e.target.closest('button')?.dataset; if (!d) return; if ('shutreader' in d) reader.close(); if ('printreader' in d) printReader(); });
reader.addEventListener('close', () => { free(reading); reading = null; $('readerpage').innerHTML = ''; reader.querySelector('[data-printreader]').hidden = false; });
const sizePages = () => $('readerpage').style.setProperty('--zoom', Math.min(1, innerWidth / 810));
addEventListener('resize', sizePages); sizePages();

// ---- The yearbook ----------------------------------------------------------
const leftOut = new Set(); // tramps someone has unticked for the yearbook
const bookTramps = (year) => state.tramps.filter((t) => !year || t.date?.startsWith(year)).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
function bookView(year) {
  const list = bookTramps(year), n = list.filter((t) => !leftOut.has(t.id)).length;
  return `<button class="back" data-year="${year}">Back to your year</button><h2>${year ? `${year} yearbook` : 'Yearbook'}</h2><p>Each tramp uses its story: write the words and choose the photos on the tramp's own page. Those with neither share a page.</p>
    ${list.length ? `<h3>${n} of ${plural(list.length, 'tramp')} in the book</h3><ul class="gear">${list.map((t) => `<li><button data-booktramp="${esc(t.id)}" role="checkbox" aria-checked="${!leftOut.has(t.id)}"><i></i><span>${esc(t.name)}<br><small>${esc([when(t.date), `${facts(t).m.km.at(-1).toFixed(1)} km`, t.story?.words && 'has words'].filter(Boolean).join(', '))}</small></span></button></li>`).join('')}</ul>` : '<p>No recorded tramps here, so the book will hold your huts and figures.</p>'}
    <div class="stick"><button class="go" data-openbook>Open the yearbook</button></div>`;
}
function openBook(year) {
  const tramps = bookTramps(year).filter((t) => !leftOut.has(t.id)), stories = tramps.map(storyData), s = tally({ visits: state.visits, tramps }, huts, year);
  const cards = cardsFor(s).map(([k]) => k).filter((k) => ['huts', 'high', 'climb', 'day'].includes(k));
  return openReader((pic, shape) => bookPages({ year, s, stories, cards, visits: state.visits, pic, shape }), stories, { title: year ? `Tramping ${year}` : 'Tramping yearbook', book: (c, k) => drawCard(c, k, s, cardOpt()) });
}
/** Handles the buttons of these pages. Returns whether it was one. */
function pressShared(d) {
  const t = ui.open?.story, again = () => { keep(); const at = $('body').scrollTop; draw(); $('body').scrollTop = at; };
  if ('story' in d) go({ story: ui.open.tramp }, 'tramps');
  else if ('totramp' in d) go({ tramp: t }, 'tramps');
  else if ('read' in d) { const data = storyData(t); openReader((pic) => storyHtml(data, pic), [data], { title: t.name || 'Tramp' }); }
  else if (d.tale) { taleOf(t)[d.tale] = !{ ends: true, notes: true, company: false, ...t.story }[d.tale]; again(); $('body').querySelector(`[data-tale="${d.tale}"]`).focus({ preventScroll: true }); }
  else if (d.talepic) { const on = inStory(t, byId(state.photos, d.talepic)); taleOf(t).pics[d.talepic] = !on; again(); }
  else if (d.talecover) { taleOf(t).cover = d.talecover; again(); }
  else if ('imout' in d || 'notout' in d) { const row = share.find('trip', d.imout || ui.open.home.id); if (row) share.sayOut(row, 'imout' in d ? Date.now() : null); }
  else if ('book' in d) go({ book: d.book }, 'tramps');
  else if (d.booktramp) { if (!leftOut.delete(d.booktramp)) leftOut.add(d.booktramp); const at = $('body').scrollTop; draw(); $('body').scrollTop = at; }
  else if ('openbook' in d) openBook(ui.open.book);
  else return false;
  return true;
}

// ---- Today, and looking back -----------------------------------------------
/** The hours someone has put on a leg, or those worked out from its track. */
const hoursOfLeg = (l) => +l.leg.hours || (l.way ? roundHours(l.way.hours * (myPace() ?? 1)) : 0);
const today = createToday({
  esc, plural, metres, hrs, huts, planLegs, badge, alerts: () => alerts, outNow, isBagged, gps: { get here() { return low.on && Date.now() - gps.here?.at > 130000 ? null : gps.here; } }, need,
  hoursOf: hoursOfLeg, tidesOn: (...a) => tides.onDay(...a),
  redraw: () => { if (ui.open?.today && document.activeElement?.id !== 'td-names') redrawHere(); },
});
const back = createBack({
  esc, plural, when, isoDay, huts, state: () => state, facts, onTramp: (t) => album.onTramp(t), near: (p) => nearestHut(huts, p.lat, p.lon).hut, draw, look,
});
function openToday(p) {
  go({ today: p }, 'plan');
  if (innerWidth <= 760) snap(stops()[2]);
  today.quietly(p).catch(() => {});
}
/** Keeps the page to the minute while it is being looked at. */
function tickToday() { const p = ui.open?.today; if (!p || document.hidden || document.activeElement?.id === 'td-names') return; redrawHere(); if (!low.on || gps.here) today.quietly(p).catch(() => {}); }
setInterval(tickToday, 60000);
document.addEventListener('visibilitychange', tickToday);

// ---- A course for a watch ------------------------------------------------
/** The figures for the whole plan, or one day of it. */
const courseTotal = (p, day = null) => inOneLine(legWords(p.days.filter((_, i) => day === null || i === day).flatMap((d) => d.legs), p.region));
/** The whole plan as a line to follow, or one day of it. */
const courseFor = (p, day = null) => courseOf(planLegs(p).filter((l) => day === null || l.day === day), (x) => hutIds.has(x.id));
/** What a plan's line leaves out or only guesses at. */
const courseGaps = (all, straight) => `${all.straight.length ? `<p class="access"><b>Part of this has no mapped track.</b> ${straight}: ${all.straight.map(([a, b]) => esc(`${a} to ${b}`)).join('; ')}.</p>` : ''}
    ${all.unknown.length ? `<p class="access"><b>Left out, as the map doesn't have ${all.unknown.length === 1 ? 'it' : 'them'}:</b> ${all.unknown.map(esc).join(', ')}.</p>` : ''}
    ${all.blank.length ? `<p class="access"><b>This is not the whole way yet.</b> The plan has a stop missing ${esc(all.blank.join(' and '))}. Fill it in to get that part too.</p>` : ''}`;
function watchView(p) {
  const back = '<button class="back" data-toplan>Back to the plan</button><h2>Send to your watch</h2>';
  if (!networks[p.region]) return `${back}<p>The tracks are still loading. If you have no reception and this area is not saved, try again when you are online.</p>`;
  const all = courseFor(p), far = (c) => `${c.km.toFixed(1)} km`;
  const days = p.days.length > 1 ? p.days.map((_, i) => [i, courseFor(p, i)]).filter(([, c]) => c.points.length > 1) : [];
  if (all.points.length < 2) return `${back}<p>A course needs at least two places. Fill in where you start or finish in the plan first, such as a road end.</p>`;
  return `${back}${careful.brief(p)}${courseGaps(all, 'The course is only a straight line here, so don\'t follow it on the ground')}
    <p class="waysum">${esc(courseTotal(p))}</p>
    <h3>Straight to the watch</h3>${watchApp.view()}
    <h3>As a file</h3><p>Save the way as a GPX file and Garmin Connect makes it a course, which the watch can follow with no reception.</p>
    <button class="alt" data-gpx="all">Save ${days.length > 1 ? 'the whole trip' : 'the course'}, ${far(all)}</button>
    ${days.length > 1 ? `<p>Or a day at a time. The watch then counts down to that night's hut.</p>${days.map(([i, c]) => `<button class="alt" data-gpx="${i}">${esc(dayLabel(p, i, c))}, ${far(c)}</button>`).join('')}` : ''}
    <details><summary>How to open the file</summary><p><b>On your phone</b></p><ol><li>Save the course here.</li><li>Open the Files app, then Downloads, and tap the file. Choose Garmin Connect.</li><li>Pick hiking as the type and save it.</li><li>In the course, choose Send to Device and pick your watch, then sync.</li></ol>
    <p><b>On a computer</b></p><p>Save it here, then use Import on the <a href="https://connect.garmin.com/modern/courses" target="_blank" rel="noopener">Garmin Connect courses page</a>.</p></details>
    <p>Saving the file works without reception, but getting it to the watch either way needs a connection, so do this before you leave. The line comes from the map, not from someone's GPS, so carry a map as well.</p>`;
}
const dayLabel = (p, i, c) => `Day ${i + 1}: ${c.stops[0].name} to ${endOf(p, i)}`;
/** What of the open plan can go to the watch: all of it, and each day when there are more than one. */
function watchChoices() {
  const p = ui.open?.watch;
  if (!p || !networks[p.region]) return [];
  const days = p.days.map((_, i) => [i, courseFor(p, i)]).filter(([, c]) => c.points.length > 1);
  return [{ which: 'all', id: p.id, label: `${p.days.length > 1 ? 'the whole trip' : 'this plan'}, ${courseFor(p).km.toFixed(1)} km` },
    ...(p.days.length > 1 ? days.map(([i, c]) => ({ which: String(i), id: `${p.id}-${i + 1}`, label: `${dayLabel(p, i, c)}, ${c.km.toFixed(1)} km` })) : [])];
}
/** The whole plan or one day of it, ready for the watch app. */
async function watchRoute(which) {
  const p = ui.open.watch, day = which === 'all' ? null : +which, title = p.name || 'Tramp', name = day === null ? title : `Day ${day + 1} ${title}`, course = courseFor(p, day);
  const hours = planLegs(p).filter((l) => day === null || l.day === day).reduce((n, l) => n + (l.way?.hours ?? 0), 0);
  return { id: day === null ? p.id : `${p.id}-${day + 1}`, name, km: course.km, fit: fitCourse({ name, course, hours, height: await heightsOf(p.region) }) };
}
/** height(lat, lon) for an area, giving null all over when its heights can't be had. */
async function heightsOf(id) {
  const grid = await loadHeights(id).catch(() => null), region = REGIONS.find((r) => r.id === id); // without them Garmin works out its own
  return (lat, lon) => (grid ? heightIn(grid, region, lat, lon) : null);
}
/** Where a day finishes: the last stop on it that the map knows. */
const endOf = (p, day) => planLegs(p).filter((l) => l.day === day && l.from && l.to).at(-1).to.name;
async function saveCourse(p, which) {
  const day = which === 'all' ? null : +which, name = `${p.name || 'Tramp'}${day === null ? '' : ` day ${day + 1}`}`, course = courseFor(p, day);
  const text = gpxText({ name, course, total: courseTotal(p, day), height: await heightsOf(p.region) });
  download(new Blob([text], { type: 'application/gpx+xml' }), `${fileName(name)}.gpx`);
  toast('Course saved', 'Open it from your downloads with Garmin Connect.');
}

// ---- Tracks --------------------------------------------------------------
const routes = [];
const ways = new Map();
function wayOf(l, region) {
  if (!networks[region]) return null;
  const near = nearPlaces(region), from = findPlace(l.from, near), to = findPlace(l.to, near);
  if (!from || !to) return null;
  const via = l.via ?? [], key = `${region}|${from.id}|${to.id}|${via.join()}`;
  if (!ways.has(key)) ways.set(key, (via.length ? null : guided.whole(from, to, region, networks[region])) ?? findWay(networks[region], from.id, to.id, via));
  return ways.get(key);
}
const roundHours = (h) => Math.max(0.25, Math.round(h * 4) / 4);
/** The hours for a leg: this person's own for it, or from the map. Their own are for the usual way, not one along chosen tracks. */
function planHours(l, region) {
  const known = !l.via?.length && state.times[legKey(l.from, l.to)], way = known ? null : wayOf(l, region);
  return known || (way ? roundHours(way.hours * (myPace() ?? 1)) : '');
}
const upDown = (w) => `${metres(w.up)} up, ${metres(w.down)} down`;
/** Some legs of a plan added up, and the same in words. */
const legTotal = (legs, region) => addUp(legs.map((l) => ({ from: l.from, to: l.to, hours: l.hours, way: wayOf(l, region) })));
const legWords = (legs, region) => totalWords(legTotal(legs, region), { metres, hrs, loaded: !!networks[region] });
/** The figures under a day of a plan. Its hours are beside its name, and one leg says it all by itself. */
const dayFacts = (p, i) => (p.days[i].legs.filter((l) => l.to).length > 1 ? inOneLine({ ...legWords(p.days[i].legs, p.region), time: '' }) : '');
/** Whether a leg's stops are both on the map with no track found between them. Not known until the area's tracks are here. */
function noTrack(l, region) {
  if (!networks[region] || wayOf(l, region)) return false;
  const near = nearPlaces(region), from = findPlace(l.from, near), to = findPlace(l.to, near);
  return !!from && !!to && from !== to;
}
function wayNote(l, region) {
  const w = wayOf(l, region);
  if (!w) return noTrack(l, region) ? '<b>No known track.</b> The dotted line only joins the two places. It is not a way to walk, and its distance is not counted.' : '';
  return `${w.twiceKm > 0.1 ? `<b>${w.twiceKm.toFixed(1)} km is walked twice, as no other track joins up. Turning a track round may fix it.</b> ` : ''}By track: ${w.km.toFixed(1)} km, ${upDown(w)}, about ${hrs(roundHours(w.hours))}${w.routeKm - w.unofficialKm > 0.1 ? `. <b>${(w.routeKm - w.unofficialKm).toFixed(1)} km is a route, often unmarked</b>` : ''}${w.unofficialKm > 0.1 ? `. <b>${careful.short(w, region) || UNOFFICIAL(w.unofficialKm)}</b>` : ''}${timedBy(w) ? `. Rough or steep going, so the hours use ${timedBy(w)}` : ''}`;
}
function planLines(p) {
  const near = nearPlaces(p.region);
  return p.days.flatMap((d) => d.legs).map((l) => ({ from: findPlace(l.from, near), to: findPlace(l.to, near), way: wayOf(l, p.region) })).filter(({ from, to, way }) => from && to && (from !== to || way));
}
/** The tracks chosen for a leg, told the way they are walked. Those no longer on the map are left out. */
const tracksOf = (l, region) => (networks[region] ? (l.via ?? []).map((v) => tellTrack(networks[region], v)) : []);
/** The way so far of legs that have tracks but no stop at the end yet. */
function goingOn(p) {
  const near = nearPlaces(p.region);
  return networks[p.region] ? p.days.flatMap((d) => d.legs).filter((l) => l.via?.length && !l.to).map((l) => ({ from: findPlace(l.from, near), way: findWay(networks[p.region], findPlace(l.from, near)?.id, null, l.via) })).filter((x) => x.way) : [];
}
/** Every leg with its day and places, which are null when the name is not on the map. */
function planLegs(p) {
  const near = nearPlaces(p.region);
  return p.days.flatMap((d, day) => d.legs.map((leg) => ({ day, leg, from: findPlace(leg.from, near), to: findPlace(leg.to, near), way: wayOf(leg, p.region) })));
}
/** The track notes a plan passes, in order. */
const metOn = (p) => (state.pins.length ? pinsAlong(trackNotes(state.pins), planLegs(p).filter((l) => l.from && l.to)) : []);
const pinsOn = (p) => pins.onPlan(metOn(p), p.days.length);
/** Shows what has come in, unless someone is typing or has an alert open to read. */
const research = createResearch({ esc, plural, when, isoDay, huts, areaName: (id) => REGIONS.find((r) => r.id === id).long });
const alerts = createAlerts({ esc, plural, huts, camps, redraw: () => { const el = document.activeElement; if (!el?.matches('#body input, #body textarea, #body select') && !$('body').querySelector('details[open]')) redrawHere(); } });
/** Everything a plan says about its way: guided routes, alerts, land, phone signal and track notes. */
/** What could change or stop the trip goes above its days, and what is only good to know goes under them. */
const careful = createCareful({ esc, legsOf: planLegs, netOf: (id) => networks[id], find: (id) => guided.find(id) });
const warnPlan = (p) => careful.onPlan(p) + alertsOn(p) + tides.onPlan(p);
const drawAlong = (p) => { $('p-warn').innerHTML = warnPlan(p); $('p-pins').innerHTML = alongPlan(p); };
const alongPlan = (p) => steep.onPlan(p) + guided.onPlan(planLegs(p), p.days.length) + landOn(p) + signalOn(p) + pinsOn(p) + bridges.onPlan(planLegs(p)) + mystery.onPlan(planLegs(p)) + trout.onPlan(planLegs(p)) + footprints.onPlan(p);
const alertsOn = (p) => alerts.planSection(planLegs(p));
// ---- Public access land ----------------------------------------------------
const access = createLand({ esc, when, look }), lands = new Map(); // area -> its land, or null if it did not load
const landOn = (p) => { if (!lands.has(p.region)) needLand(p.region); return access.onPlan(lands.get(p.region), planLegs(p), p.days.length); };
/** Loads an area's land, and shows it if the layer is on. */
async function needLand(id) {
  if (lands.get(id)) return;
  const land = await loadLand(id).catch(() => null), first = !lands.has(id);
  if (lands.get(id)) return;
  lands.set(id, land);
  if (land && look.land) drawLand();
  const p = ui.open?.plan;
  if (p?.region === id && (land || first) && $('p-pins')) drawAlong(p);
}
function drawLand() {
  const on = look.land ? [...lands.values()].filter(Boolean) : [];
  if (!look.land && !look.hunting && !look.rock && !look.signal && !look.steep) show('tell');
  if (look.rockmap) rocks.draw(); else if (look.hunting) show('setLand', [...hunts.values()].filter(Boolean), paintHunt); else if (look.steep) show('setLand', steep.loaded(), paintSteep); else show('setLand', on);
}
/** The land or rock in view, when its layer is on. */
function seeLand(ids) { if (look.steep) steep.see(flat() && topo && !topo.close() ? [] : ids, drawLand); if (look.rockmap) for (const id of ids) rocks.need(id); if (look.land) for (const id of ids) if (!isGap(id)) needLand(id); if (look.hunting) for (const id of ids) needHunt(id); }
/** A tap on the ground of either map. reach is how many metres wide of it a finger may be, and gap gives the pixels from it to a line. */
async function tapGround(tap) {
  const mine = ++taps;
  if (pickTramp(tap)) return;
  const { lat, lon, reach } = tap;
  if (!flat() && !placer.isPlacing() && !picker.isOn()) { // the topo map's lines take their own taps
    const label = trackLabel(tap);
    map.tell(lat, lon, label);
    if (label) return;
  }
  if (!(look.land || look.hunting || look.rock || look.signal || look.iceage || look.steep) || placer.isPlacing() || picker.isOn()) return;
  const which = flat() ? topo : map, lot = look.land ? access.spot(landAt([...lands.values()].filter(Boolean), lat, lon, reach), lat, lon) : '', bars = look.signal ? signal.spot([...signals.values()].filter(Boolean), lat, lon) : '', cold = look.iceage ? await iceAge.spot(lat, lon) : '', incline = look.steep ? steep.spot(lat, lon) : '', game = look.hunting ? hunting.spot(huntAt([...hunts.values()].filter(Boolean), lat, lon), huntDate()) : '', soon = cold + lot + game + incline + bars;
  if (mine !== taps) return;
  if (soon) which.tell(lat, lon, soon);
  const rock = look.rock && !look.hunting ? await rocks.spot(lat, lon) : ''; // the first tap in an area has its file to wait for
  if (mine === taps && !placer.isPlacing() && look.rock && rock) which.tell(lat, lon, soon + rock); else if (mine === taps && !soon) which.tell();
}
let taps = 0;
/** What the guided route or track under a tap on the 3D map is, as the topo map says it. */
function trackLabel({ gap }) {
  const here = hereId(), shown = leading.filter((r) => { const m = r.points[r.points.length >> 1]; return onMap(here, m[0], m[1]); });
  return trackUnder(shown, painting, gap)?.label;
}
// ---- Hunting areas ---------------------------------------------------------
const hunting = createHunt({ esc, when, look }), hunts = new Map(); // area -> where people may hunt, or null if it did not load
const huntDate = () => [...hunts.values()].find(Boolean)?.date;
async function needHunt(id) {
  if (hunts.get(id)) return;
  const area = await loadHunt(id).catch(() => null);
  if (hunts.get(id)) return;
  hunts.set(id, area);
  if (area && look.hunting) drawLand();
}
// ---- Phone signal ----------------------------------------------------------
const signal = createSignal({ esc, when, look }), signals = new Map(); // area -> its signal, or null if it did not load
const signalOn = (p) => { if (!signals.has(p.region)) needSignal(p.region); return signal.onPlan(signals.get(p.region), planLegs(p), p.days.length); };
const signalAtHut = (h) => { if (!signals.has(h.region)) needSignal(h.region); return `<div id="h-signal">${signal.atHut(h, signals.get(h.region))}</div>`; };
/** Loads an area's signal, and shows it wherever it is wanted. */
async function needSignal(id) {
  if (signals.get(id)) return;
  const area = await loadSignal(id).catch(() => null), first = !signals.has(id);
  if (signals.get(id)) return;
  signals.set(id, area);
  if (area && look.signal) drawSignal();
  if (!area && !first) return;
  const p = ui.open?.plan, h = ui.open?.hut;
  if (p?.region === id && $('p-pins')) drawAlong(p);
  if (h?.region === id && $('h-signal')) $('h-signal').innerHTML = signal.atHut(h, area);
}
function drawSignal() {
  if (!look.signal && !look.land && !look.hunting && !look.rock && !look.steep) show('tell');
  show('setSignal', look.signal ? [...signals.values()].filter(Boolean) : []);
}
/** The signal in view, when the layer is on. */
function seeSignal(ids) { if (look.signal) for (const id of ids) needSignal(id); }
/** The Ice Age ice in view, when the layer is on. */
function seeIce(ids) { if (look.iceage) for (const id of ids) iceAge.need(id); }
/** Turns the layer on and shows a plan's way with it. */
function showSignal(p) {
  if (!look.signal) { setLook('signal', true); drawSignal(); }
  show('tell');
  if (innerWidth <= 760) snap(stops()[0]);
  show('frame', planLegs(p).filter((l) => l.way).flatMap((l) => l.way.parts.flatMap((x) => x.points)));
}
// ---- How steep it is -------------------------------------------------------
const steep = createSteep({ esc, metres, look, ui, networks, planLegs, drawAlong: (p) => { if ($('p-pins')) drawAlong(p); }, openPlan: () => openPlan(), show, drawLines });
/** Turns the layer on and shows a plan's way with it, or one climb of it. */
async function showSteep(p, no = null) {
  if (no === null && !look.steep) await flip('steep');
  const c = no === null ? null : steep.climb(p, no);
  show('tell');
  if (innerWidth <= 760) snap(stops()[0]);
  show('frame', c ? c.points : planLegs(p).filter((l) => l.way).flatMap((l) => l.way.parts.flatMap((x) => x.points)));
}
// ---- Rock ------------------------------------------------------------------
const rocks = createRock({
  esc, ui, look, huts, areaName, go, show, here: hereId,
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (id, lat, lon) => (onMap(hereId(), lat, lon) ? null : goThere({ region: id })),
});
for (const box of ['marks', 'topomap']) $(box).addEventListener('click', (e) => { const d = e.target.closest('button:is([data-rockmore],[data-iceage],[data-steep],[data-hunt])')?.dataset; if (d) { e.stopPropagation(); show('tell'); if ('iceage' in d) go({ iceage: true }); else if ('hunt' in d) go({ hunt: true, ...(ui.open && { from: ui.open }) }, ui.tab); else if ('steep' in d) go({ steep: true, ...(ui.open && { from: ui.open }) }, ui.tab); else rocks.more(); } });
const iceAge = createIce({
  esc, ui, look, huts, areaName, go, here: hereId, map: () => map, topo: () => topo, tell: () => show('tell'), fly: (lat, lon) => { if (innerWidth <= 760) snap(stops()[0]); show('focus', lat, lon); }, flip: async (k) => { await flip(k); redrawHere(); }, bar: $('icebar'),
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
});
/** Turns the layer on and goes to where a plan leaves public land. */
function showOff(p) {
  if (!look.land) { setLook('land', true); drawLand(); }
  const off = planLegs(p).filter((l) => l.way).flatMap((l) => stretches(lands.get(p.region), l.way)).sort((a, b) => b.km - a.km);
  if (innerWidth <= 760) snap(stops()[0]);
  show('frame', off.flatMap((s) => s.points));
}
const ends = createRoadends({ places, networks, huts, access: hutAccess, pace: myPace, alerts: () => alerts, esc, hrs, own: { form: (end) => ownEnds.form(end), foot: () => ownEnds.foot(), addButton: () => ownEnds.addButton() } });
function drawEnds() {
  const every = look.ends || picker.isOn();
  show('setEnds', REGIONS.flatMap(({ id }) => ends.list(id)).filter((e) => every || e.own)); // one's own always show
  map?.setRoads(look.ends ? ends.lines : [], look.ends ? ends.written : []);
}
const campsites = createCamps({
  esc, plural, metres, hrs, huts, areaName, thingsThere: whatIsThere, readOn: CLOSED_AT, alerts,
  own: { form: (c) => ownEnds.form(c), foot: () => ownEnds.foot(), addButton: () => ownEnds.addCampButton(), joined: (c) => ownEnds.joined(c) },
  wayTo(c, h) { const w = c.region && wayOf({ from: c.name, to: h.name }, c.region); return w ? { km: w.km, time: roundHours(w.hours * (myPace() ?? 1)) } : null; },
});
const drawCamps = () => show('setCamps', look.camps || picker.isOn() ? camps : camps.filter((c) => c.own));
/** A tap on a numbered sign: a stop of an explorers' journey, or the foot of a climb. */
function pickStep(s) {
  if (!s.climb) return explorers.pick(s);
  if (innerWidth <= 760) snap(stops()[1]);
  $('body').querySelector(`button[data-climb="${s.no}"]`)?.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
}
async function pickCamp(camp) {
  if (placer.isPlacing()) return;
  ui.open = null;
  if (camp.region && camp.region !== ui.region) await setRegion(camp.region);
  go({ camp }, 'plan');
  show('focus', camp.lat, camp.lon);
}
async function pickEnd(end) {
  if (placer.isPlacing()) return;
  ui.open = null;
  if (end.region !== ui.region) await setRegion(end.region);
  go({ end }, 'plan');
  show('focus', end.lat, end.lon);
}
/** Makes a road end the start of a plan that has none on the map. True if it did. */
function startPlanAt(plan, end) {
  const legs = plan.days[0].legs;
  if (plan.region !== end.region || findPlace(legs[0]?.from, nearPlaces(plan.region))) return false;
  if (!legs.length) legs.push({ from: '', to: '', hours: '' });
  legs[0].from = end.name;
  const way = legs[0].hours ? null : wayOf(legs[0], plan.region);
  if (way) legs[0].hours = roundHours(way.hours * (myPace() ?? 1));
  keep();
  return true;
}
/** Makes a campsite the last stop of a day of a plan, if that day has none that is on the map. False if it was not needed. */
function stopPlanAt(plan, camp, day) {
  const near = nearPlaces(plan.region), legs = plan.days[day]?.legs;
  if (!legs || !near.includes(camp) || findPlace(legs.at(-1)?.to, near)) return false;
  if (!legs.length) legs.push({ from: plan.days[day - 1]?.legs.at(-1)?.to ?? '', to: '', hours: '' });
  const leg = legs.at(-1), next = plan.days[day + 1]?.legs[0], was = leg.to;
  leg.to = camp.name;
  if (next && (!next.from || next.from === was)) next.from = camp.name;
  for (const l of [leg, next]) {
    const way = l && !l.hours && wayOf(l, plan.region);
    if (way) l.hours = roundHours(way.hours * (myPace() ?? 1));
  }
  keep();
  return true;
}
/** The campsites a plan stops at, with a way through to their pages. */
function planCamps(p) {
  const used = new Set(planLegs(p).flatMap((l) => [l.from, l.to]).filter((s) => s?.camp));
  return used.size ? `<h3>Campsites</h3><ul>${[...used].map((c) => campsites.row(c, true)).join('')}</ul>` : '';
}
/** The road ends a plan uses, with a way through to the access notes. */
function planEnds(p) {
  const near = places.filter((x) => x.region === p.region && !hutIds.has(x.id));
  const used = new Set(p.days.flatMap((d) => d.legs).flatMap((l) => [findPlace(l.from, near), findPlace(l.to, near)]).filter(Boolean));
  return used.size ? `<h3>Getting there</h3>${[...used].map((e) => endRow(e, carNote(e) || 'Access notes and huts from here', esc)).join('')}` : '';
}
/** The maps of neighbouring areas overlap. The topo map shows them side by side, so it leaves out a track another area has already drawn. */
const once = (list) => {
  const order = [...new Set(list.map((r) => r.region))];
  return list.filter((r) => { const m = r.points[r.points.length >> 1]; return !order.slice(0, order.indexOf(r.region)).some((id) => onMap(id, m[0], m[1])); });
};
function drawRoutes() {
  painted = recordings();
  const shown = !look.tracks ? [] : routes.filter((r) => !((r.kind === 'guide' && !look.guided) || (r.kind === 'walked' && !look.recorded))); // so that what is left is really on a map
  const list = !look.walked ? shown : shown.map((r) => {
    const { done, todo } = walkedOf(networks[r.region], painted).lines[r.line];
    return done.length ? { ...r, done, todo, label: `${r.label}<br><b>${todo.length ? 'You have walked part of this' : 'You have walked this'}</b>` } : r;
  });
  painting = list;
  map?.setRoutes(list);
  topo?.setRoutes(once(list));
}
// ---- Every track walked --------------------------------------------------
const recordings = () => state.tramps.map((t) => t.points);
let painting = []; // the tracks on the maps, with the walked pieces of each
let painted = []; // the recordings the coloured tracks on the maps were worked out from
/** Colours the maps in again if a tramp has come or gone. */
async function recolour() {
  const now = recordings();
  if (now.length === painted.length && now.every((p, i) => p === painted[i])) return;
  painted = now;
  for (const net of Object.values(networks)) await warm(net, now);
  if (painted !== now) return; // it changed again meanwhile
  drawRoutes();
  tellWalked();
}
// ---- Guided routes ---------------------------------------------------------
const guided = createGuided({ esc, plural, metres, hrs, pace: myPace, near: nearPlaces, ui, keep, go, toast, changed: rerouted, way: (r) => { const net = networks[r.region]; return net?.mapped ? { mapped: net.mapped.has(r.id), there: findWay(net, `${r.id}/start`, `${r.id}/finish`), back: findWay(net, `${r.id}/finish`, `${r.id}/start`) } : null; } });
let leading = []; // the guided routes on the maps
const drawGuided = () => {
  leading = look.guided ? guided.all().map((r) => ({ points: r.points, way: r.way, pointed: pointed(r), label: guided.label(r) })) : [];
  show('setGuided', leading);
};
/** Opens a guided route's page and shows it on the map. */
async function openRoute(r, lower = false) {
  if (!r) return;
  if (Array.isArray(r)) { if (!look.guided) { setLook('guided', true); drawGuided(); drawRoutes(); } if (innerWidth <= 760) snap(stops()[0]); return show('frame', r.flatMap((x) => x.points)); } // the sections of one file
  if (!look.guided) { setLook('guided', true); drawGuided(); drawRoutes(); }
  if (r.region !== ui.region) { ui.open = null; await setRegion(r.region); }
  if (ui.open?.groute !== r.id) go({ groute: r.id }, 'plan');
  if (lower && innerWidth <= 760) snap(stops()[0]);
  show('frame', r.points);
}
const footprints = createFootprints({
  esc, when, plural, huts, ui, look, go,
  redraw: () => {
    if (ui.open?.footprints || ui.open?.footprint || $('footprints')) redrawHere();
    if (ui.open?.footprint) drawLines();
    if (openPlan() && $('p-pins')) $('p-pins').innerHTML = alongPlan(openPlan());
  },
  planPath: (p) => planLines(p).flatMap((l) => [null, ...(l.way?.parts.flatMap((x) => x.points) ?? [])]),
});
const footPoints = (id) => { const points = id ? footprints.line(id) : []; return points.length ? points : undefined; };
const footLine = () => { const points = footPoints(ui.open.footprint); return points ? [{ way: { parts: [{ points, formed: true }] } }] : []; };
function planRoute(r) {
  const [from, to] = guided.endNames(r), p = { id: newId(), name: r.name.slice(0, 200), region: r.region, start: '', notes: '', days: [{ legs: legsVia(from, [to], r.region) }] };
  state.plans.unshift(p);
  keep(); go({ plan: p }, 'plan');
  toast('Plan started', 'Add the way in and out as more stops.');
}
/** Adds chosen files as guided routes. */
async function addRoutes(files) {
  const recs = [], notes = [];
  for (const f of files) try { recs.push(...await readRecording(f.name, await f.arrayBuffer())); } catch (e) { notes.push(`${f.name}: ${e.message}`); }
  await takeRoutes(recs, notes);
}
async function takeRoutes(files, notes) {
  const recs = guided.split(files);
  for (const r of recs) if (r.points.some((p) => p[2] == null)) await addHeights(r); // the climb decides the hours each way
  const last = guided.add(recs, notes);
  if (last && recs.length === 1) await openRoute(last); else go({ groutes: true }, 'plan');
  if (last && recs.length > 1) notes.unshift(`${plural(recs.length, recs.some((r) => r.set) ? 'section' : 'route')} read.`);
  ui.msg = notes.length ? `<div class="msg" role="status">${notes.map((n) => `<p>${esc(n)}</p>`).join('')}</div>` : '';
  draw();
}
async function addHeights(rec) {
  const id = regionOf(rec.points), grid = id && await loadHeights(id).catch(() => null);
  if (!grid) return;
  const close = courseOf([{ from: { id: 1, lat: rec.points[0][0], lon: rec.points[0][1] }, to: { id: 2 }, leg: {}, way: { parts: [{ points: rec.points }] } }]).points; // far points would miss the hills between them
  rec.points = close.map((p) => [p[0], p[1], heightIn(grid, regionById(id), p[0], p[1])]);
}
for (const box of ['marks', 'topobox']) $(box).addEventListener('click', (e) => { const d = e.target.closest('[data-groute],[data-path]')?.dataset; if (d?.path) openPath(d.path); else if (d) { map?.tell(); openRoute(guided.find(d.groute)); } });
const kms = (n) => (n > 0 && n < 9.95 ? n.toFixed(1) : Math.round(n).toLocaleString('en-NZ'));
const walkedSay = () => { const w = networks[ui.region] && walkedOf(networks[ui.region], recordings()); return w ? `${percent(w.done, w.km)}% of ${areaName(ui.region)}` : ''; };
const walkedButton = () => (state.tramps.length ? `<button class="lines" data-walked><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M3 21c9 0 5-9 13-9s4 8 12 6 4-13 17-15M3 21h.01M45 3h.01"/></svg><span>Tracks walked<small id="walkedsay">${esc(walkedSay())}</small></span></button>` : '');
const tellWalked = () => { if ($('walkedsay')) $('walkedsay').textContent = walkedSay(); };
/** What is still to walk of a named track, or all of it once it is done, as lines for the maps. */
function leftOf(name) {
  const net = networks[ui.region], w = net && walkedOf(net, recordings()), t = w?.names.find((x) => x.name === name);
  if (!t) return [];
  const left = t.parts.flatMap((i) => w.lines[i].todo.map((points) => ({ points, formed: isFormed(net.lines[i].kind), unofficial: false })));
  return [{ way: { parts: left.length ? left : t.parts.map((i) => ({ points: net.lines[i].points, formed: true })) }, tint: left.length ? '#2f86e0' : '#f2622e' }];
}
async function openWalked() {
  go({ walked: true }, 'tramps');
  for (const id of new Set(state.tramps.map((t) => t.region))) if (REGIONS.some((r) => r.id === id)) await need(id).catch(() => {});
  if (ui.open?.walked) { ui.open.asked = true; redrawHere(); }
}
function walkedView() {
  const net = networks[ui.region], all = recordings(), back = '<button class="back" data-back>Done</button>', title = `<h2>Tracks walked in ${esc(areaName(ui.region))}</h2>`;
  const meter = (done, km) => `<span class="meter"><i style="width:${percent(done, km)}%"></i></span>`;
  const others = REGIONS.filter((r) => r.id !== ui.region && state.tramps.some((t) => t.region === r.id)).map((r) => {
    const w = networks[r.id] && walkedOf(networks[r.id], all);
    return `<li><button class="walk" data-region="${r.id}"><strong>${esc(r.name)}</strong><b>${w ? `${percent(w.done, w.km)}%` : ''}</b>${w ? meter(w.done, w.km) : ''}<small>${w ? `${kms(w.done)} of ${kms(w.km)} km` : ui.open.asked ? 'The tracks here are not saved on this device' : 'Loading…'}</small></button></li>`;
  }).join('');
  const rest = others ? `<h3>Your other areas</h3><ul>${others}</ul>` : '';
  if (!net) return `${back}${title}<p>${ui.open.asked ? 'The tracks here are not saved on this device. Open this page again when you have reception.' : 'The tracks are still loading.'}</p>${rest}`;
  const w = walkedOf(net, all), left = (t) => t.km - t.done, isDone = (t) => percent(t.done, t.km) === 100;
  const row = (t) => `<li><button class="walk" data-track="${esc(t.name)}" aria-pressed="${ui.open.track === t.name}"><strong>${esc(t.name)}</strong><b>${isDone(t) ? 'Done' : `${kms(left(t))} km to go`}</b>${t.done && !isDone(t) ? meter(t.done, t.km) : ''}<small>${t.done && !isDone(t) ? `${kms(t.done)} of ${kms(t.km)} km` : isDone(t) ? `${kms(t.km)} km` : 'Not started'}</small></button></li>`;
  const list = (head, some) => (some.length ? `<h3>${head}</h3><ul>${some.map(row).join('')}</ul>` : '');
  const named = w.names.reduce((n, t) => [n[0] + t.done, n[1] + t.km], [0, 0]);
  return `${back}${title}
    <div class="won"><b>${percent(w.done, w.km)}%</b><span>${kms(w.done)} of ${kms(w.km)} km</span></div>${meter(w.done, w.km)}
    <p><small>${look.tracks && look.walked ? 'Orange on the map is walked.' : 'Turn on the tracks and their colouring in Settings to see them on the map.'} It comes from your recorded tramps, so walks without a recording are not counted.${w.extra >= 0.1 ? ` You have also walked ${kms(w.extra)} km of unofficial or closed tracks, which are left out of the total.` : ''}</small></p>
    ${w.names.length ? '<p><small>Tap a track to see it on the map, with what is left in blue.</small></p>' : ''}
    ${list('Partly walked', w.names.filter((t) => t.done && !isDone(t)).sort((a, b) => left(a) - left(b)))}
    ${list('Still to walk', w.names.filter((t) => !t.done).sort((a, b) => a.name.localeCompare(b.name, 'en-NZ')))}
    ${list('Walked end to end', w.names.filter(isDone).sort((a, b) => b.km - a.km))}
    ${w.km - named[1] > 0.1 ? `<p><small>Another ${kms(w.km - named[1])} km of tracks have no name on the map. You have walked ${kms(w.done - named[0])} km of them.</small></p>` : ''}
    ${rest}`;
}
/** Track this tramp was the first to cover, for its page. */
function newTrack(t) {
  const net = networks[t.region];
  if (!net) return '';
  const km = newKm(net, t.points, state.tramps.filter((x) => x !== t && x.date && t.date && x.date < t.date).map((x) => x.points));
  return km >= 0.1 ? `<p><strong>${kms(km)} km of it was track you had not recorded before.</strong></p>` : '';
}
/** Puts an area's campsites and guided routes on its tracks. */
function joinUp(id) {
  const routes = guided.list(id);
  joinCamps(networks[id], [...campsOn(id), ...places.filter((p) => p.own && p.region === id), ...routeEnds(routes), ...timeEnds(id)]);
  joinRoutes(networks[id], routes, [...nearHuts(id), ...campsOn(id), ...timeEnds(id)]);
  useTimes(networks[id], id);
}
/** Takes in guided routes that have come, gone or been changed. */
function rerouted() {
  fillPlaces(places, state.pins);
  ends.forget();
  for (const id of Object.keys(networks)) joinUp(id);
  ways.clear(); listed = '';
  drawGuided(); drawEnds(); drawCamps(); drawLines();
}
const loading = new Map(); // area -> a promise of its tracks
let recordHere; // called once the record has been read, or could not be
const record = new Promise((ok) => { recordHere = ok; });
/** Loads an area's tracks, roads and road ends, once, and shows them. */
function need(id) {
  if (!isGap(id)) names.learn(id);
  if (!loading.has(id)) {
    const job = loadRange(id).then(async (file) => {
      const net = buildNetwork(file);
      await record; // the road ends and guided routes someone added go on the tracks too, and the tracks can get here first
      await warm(net, recordings());
      networks[id] = net;
      places.push(...roadPlaces(net, id, inRegion(id), places));
      joinUp(id);
      ends.learn(id, file.access);
      routes.push(...net.lines.map((e, line) => ({
        region: id, line, kind: e.kind, points: e.points, formed: isFormed(e.kind), unofficial: isUnofficial(e.kind),
        label: `<b>${esc(e.name || kindName(e.kind))}</b>${e.name ? `<br>${kindName(e.kind)}` : ''}<br>${e.km.toFixed(1)} km to the next junction<br><button class="popgo" data-path="${id}|${line}">Open this track</button>`,
      })));
      drawRoutes();
      drawEnds();
      tellWalked();
      const open = ui.open;
      if ((open?.hut || open?.camp || open?.walked || open?.tramp || open?.ends || open?.end || open?.next || open?.finish || open?.footprint || openPlan()) && !$('body').contains(document.activeElement)) { const at = $('body').scrollTop; draw(); $('body').scrollTop = at; } else listPlaces(openPlan()?.region ?? ui.region);
      if (!open && ui.tab === 'plan') redrawHere(); // the plans' cards name the huts along the tracks
      drawLines();
    });
    loading.set(id, job);
    job.catch(() => loading.delete(id));
  }
  return loading.get(id);
}
let listed = '';
/** The huts and road ends offered while typing a stop of a plan. */
function listPlaces(region) {
  const key = `${region}|${!!networks[region]}`;
  if (listed === key) return;
  listed = key;
  $('places').innerHTML = nearPlaces(region).filter((p) => !p.camp || !p.closed).map((p) => `<option value="${esc(p.name)}">`).join('');
}
function createPlan(hut = null, end = null) {
  const p = { id: newId(), name: hut ? `${hut.name} trip` : '', region: (hut ?? end)?.region ?? ui.region, start: '', notes: '', days: [{ legs: [{ from: end?.name ?? '', to: hut?.name ?? '', hours: '' }] }] };
  state.plans.unshift(p);
  keep(); go({ plan: p }, 'plan');
}
/** Marks a plan completed: its huts are bagged, and it moves from the plans to the finished tramps. */
function finishPlan(p) {
  if (isBlank(p)) return toast('No stops yet', 'Add where you went first.');
  const today = isoDay(new Date());
  if (!p.start && !confirm('This plan has no date, so its huts will be bagged without one. Mark it completed anyway? To add a date, cancel and pick the first day.')) return;
  if (unfinished(p, today) && !confirm(`This plan runs until ${when(addDays(p.start, p.days.length - 1))}. Mark it completed already?`)) return;
  const news = newHuts(p), before = medals();
  // Huts bagged before get another visit, unless this trip is already counted. Without a date there is no telling.
  const back = !p.start ? [] : planHuts(p, nearHuts(p.region)).map(({ hut, day }) => ({ hut, date: addDays(p.start, day) }))
    .filter(({ hut, date }) => isBagged(hut.id) && !beenTo(hut.id).some((x) => x.date && sameTrip(x.date, date)));
  back.forEach(({ hut, date }) => (state.visits[hut.id].again ??= []).push({ date }));
  news.forEach(({ hut, day }) => { state.visits[hut.id] = { date: p.start ? addDays(p.start, day) : '', note: '' }; });
  p.done = today;
  keep(); go({ plan: p }, 'tramps');
  const names = (list) => list.map((x) => x.hut.name).join(', ');
  toast('Moved to your finished tramps', [news.length && `${plural(news.length, 'hut')} bagged: ${names(news)}`, back.length && `Another visit to ${names(back)}`].filter(Boolean).join('. '));
  cheer(before, 3600);
}

// ---- Tramps --------------------------------------------------------------
const cache = new WeakMap();
function facts(t) {
  if (!cache.has(t)) {
    const m = measure(t.points);
    cache.set(t, { m, ...legsOf(t.points, hutsAlong(t.points), m) });
  }
  return cache.get(t);
}
const visitsOf = (t) => facts(t).visits;
const dateOf = (s) => (s ? isoDay(new Date(s * 1000)) : '');
/** Where each day of a tramp starts. */
const daysIn = (t) => (facts(t).days ??= daysOf(t.points, dateOf));
/** The date of a tramp, or the first and last of several. */
function spanOf(t) {
  const a = t.date, b = daysIn(t).at(-1)?.date;
  if (!a || !b || a >= b) return when(a);
  const short = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-NZ', { day: 'numeric', ...(a.slice(0, 7) !== b.slice(0, 7) && { month: 'short' }), ...(a.slice(0, 4) !== b.slice(0, 4) && { year: 'numeric' }) });
  return `${short(a)} to ${when(b)}`;
}
const sleeps = () => [...huts, ...camps];
let runs = { key: '', list: [] };
/** Tramps that look like days of one trip and have not been joined or told apart. */
function runsNow() {
  const key = state.tramps.map((t) => t.id + (t.apart ? '!' : '')).join();
  if (runs.key !== key || runs.list.flat().some((t) => !state.tramps.includes(t))) runs = { key, list: trips(state.tramps, sleeps()) };
  return runs.list;
}
function runCard(run) {
  const names = [...new Set(run.map((t) => t.name))].slice(0, 4).join(', '), a = when(run[0].date), b = spanOf(run.at(-1));
  return `<div class="msg" role="group" aria-label="Recordings to join"><p><b>${run.length} recordings that follow on from each other</b></p><p>${esc(names)}. ${a} to ${b.replace(/^.* to /, '')}.</p><p>Join them and the video, the flight and the story cover the whole tramp.</p>
    <div class="pick"><button class="go" data-join="${run[0].id}">Join them</button><button class="alt" data-unjoin="${run[0].id}">They are separate</button></div></div>`;
}
/** Puts one tramp in the place of its days. */
function joinTramps(run) {
  const t = join(run, newId());
  t.region = sheetOf(t.points) ?? t.region;
  for (const x of run) share.drop('story', x.id);
  state.tramps.splice(0, state.tramps.length, ...state.tramps.filter((x) => !run.includes(x)), t);
  return t;
}
async function joinRun(run) {
  if (run.some((t) => share.find('story', t.id)) && !confirm('Join these days? The link to a story you have shared from one of them stops working. The story itself is kept, and you can share the joined one.')) return;
  const t = joinTramps(run);
  keep();
  await openTramp(t);
  toast('Joined into one tramp', `${kms(facts(t).m.km.at(-1))} km over ${plural(daysIn(t).length, 'day')}. You can separate them again at the bottom of this page.`);
}
/** Opens the page for joining a tramp to others, with any that follow on from it ticked. */
function chooseJoin(t) {
  const run = runsNow().find((r) => r.includes(t)) ?? [];
  go({ joining: { t, on: new Set(run.filter((x) => x !== t)), all: false } }, 'tramps');
  show('frame', [t, ...run].flatMap((x) => x.points));
}
const FEW_JOINS = 6;
function joinView(j) {
  const able = joinable(j.t, state.tramps), on = able.filter((x) => j.on.has(x)), list = j.all ? able : able.filter((x, i) => i < FEW_JOINS || j.on.has(x)), whole = [j.t, ...on];
  return `<button class="back" data-joinback>Back to the tramp</button><h2>Join ${esc(j.t.name)}</h2><small>${esc(`${spanOf(j.t)}, ${kms(facts(j.t).m.km.at(-1))} km`)}</small>
    <p>Tap the other parts on the map, or choose them here. The closest in time are first.</p>
    <ul class="found">${list.map((x) => `<li><label><input type="checkbox" data-joinpick="${esc(x.id)}"${j.on.has(x) ? ' checked' : ''}><span><b>${esc(x.name)}</b><small>${esc([`${spanOf(x)}, ${kms(facts(x).m.km.at(-1))} km`, [...new Set(visitsOf(x).map((v) => v.hut.name))].slice(0, 4).join(', ')].filter(Boolean).join('. '))}</small></span></label></li>`).join('')}</ul>
    ${list.length < able.length ? `<button class="link" data-joinall>Show all ${able.length}</button>` : ''}
    <button class="go" data-joinnow${on.length ? '' : ' disabled'}>${on.length ? `Join these ${whole.length}, ${kms(whole.reduce((n, x) => n + facts(x).m.km.at(-1), 0))} km` : 'Choose what to join'}</button>
    <p><small>You can separate them again at any time.</small></p>`;
}
function pickJoin(x) {
  const { on } = ui.open.joining;
  if (!on.delete(x)) on.add(x);
  redrawHere(); drawLines();
}
function splitTramp(t) {
  if (!confirm(`Separate this into its ${t.parts.length} recordings again?${share.find('story', t.id) ? ' The link to its story stops working.' : ''}`)) return;
  share.drop('story', t.id);
  state.tramps.splice(state.tramps.indexOf(t), 1, ...split(t, { newId, dayOf: dateOf, regionOf: sheetOf }));
  keep(); go(null);
}
function profile(points, km, w = 340, h = 64) {
  const step = Math.max(1, Math.floor(points.length / 300));
  const pts = points.map((p, i) => [km[i], p[2]]).filter((p, i) => p[1] !== null && i % step === 0);
  if (pts.length < 2) return { d: '', y: () => h };
  const lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(...pts.map((p) => p[1]), lo + 100), end = km.at(-1) || 1;
  const y = (v) => h - 3 - (v - lo) / (hi - lo) * (h - 8);
  return { y, d: `M${pts.map((p) => `${(p[0] / end * w).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('L')}` };
}
function trampCard(t, area = '') {
  const { m } = facts(t), d = profile(t.points, m.km).d;
  return `<button class="trip" data-tramp="${esc(t.id)}"><strong>${esc(t.name)}</strong><small>${esc([area, spanOf(t), `${m.km.at(-1).toFixed(1)} km`, m.moving.at(-1) && hrs(m.moving.at(-1) / 3600)].filter(Boolean).join(', '))}</small>
    ${d ? `<svg viewBox="0 0 340 64" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L340 64L0 64Z" class="fillp"/><path d="${d}" fill="none" stroke="#f2622e" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>` : ''}</button>`;
}
/** When a completed plan was walked, or when it was marked if it had no date. */
const doneWhen = (p) => (!p.start ? `marked completed ${when(p.done)}` : p.days.length > 1 ? `${when(p.start)} to ${when(addDays(p.start, p.days.length - 1))}` : when(p.start));
function doneCard(p) {
  const t = planTotals(p), past = hutsPassed(planLegs(p), nearHuts(p.region));
  return `<button class="trip" data-plan="${esc(p.id)}"><strong>${esc(p.name || 'Untitled plan')}</strong><small>${esc(['Completed plan', doneWhen(p), plural(p.days.length, 'day'), t.total && `${hrs(t.total)} planned`].filter(Boolean).join(', '))}</small>${past.length ? `<small class="onhuts">${past.length > 1 ? 'Huts' : 'Hut'}: ${esc(hutLine(past))}</small>` : ''}</button>`;
}
/** Recorded tramps and completed plans together, the latest first. */
const finishedCards = (tramps, done) => [...tramps.map((t) => [t.date, () => trampCard(t)]), ...done.map((p) => [p.start || p.done, () => doneCard(p)])].sort(([a], [b]) => b.localeCompare(a)).map(([, card]) => card()).join('');
function trampList() {
  const done = state.plans.filter((p) => p.done && p.region === ui.region);
  const latest = (list) => list.sort((a, b) => b.date.localeCompare(a.date)), mine = latest(state.tramps.filter((t) => t.region === ui.region));
  // Walks on the sheets between the hut areas are listed whichever area is open, as there is no hut list to find them from.
  const away = latest(state.tramps.filter((t) => isGap(t.region))).sort((a, b) => (b.region === ui.gap) - (a.region === ui.gap));
  const others = away.length ? `<h3>Away from the hut areas</h3>${away.map((t) => trampCard(t, nameOfTramp(t) || areaName(t.region))).join('')}` : '';
  return runsNow().slice(0, 3).map(runCard).join('') + (state.tramps.length ? `<div class="pick addtramp"><button class="alt" data-tab="garmin">Add a tramp</button><button class="alt" data-walked>Tracks walked</button></div>` : done.length ? '<button class="alt" style="margin-bottom:18px" data-tab="garmin">Add a tramp</button>' : '') + (ui.gap ? others : '') + (ui.gap && others && (mine.length || done.length) ? `<h3>${esc(areaName(ui.region))}</h3>` : '') + (finishedCards(mine, done) || (ui.gap && others ? '' : `<p>No tramps recorded in this area yet. Add one from Garmin and it will show here, ready to replay. Plans you mark completed come here too.</p>${state.tramps.length ? '' : '<button class="go" data-tab="garmin">Add from Garmin</button>'}`)) + (ui.gap ? '' : others);
}
function trampView(t) {
  const { m, legs } = facts(t), timed = m.moving.at(-1) > 0;
  const max = Math.max(0.1, ...legs.map((l) => Math.max(l.hours, state.times[legKey(l.from, l.to)] || 0)));
  return `<button class="back" data-back>${ui.open.from ? 'Tramps along here' : 'All tramps'}</button><h2>${esc(t.name)}</h2><small>${esc([spanOf(t), daysIn(t).length > 1 && plural(daysIn(t).length, 'day'), walkOf(t).day && 'Day walk', isGap(t.region) && nameOfTramp(t)].filter(Boolean).join(' · '))}</small>
    <div class="figs"><div><b>${m.km.at(-1).toFixed(1)} km</b><span>walked</span></div><div><b>${timed ? hrs(m.moving.at(-1) / 3600) : 'No times'}</b><span>moving</span></div><div><b>${metres(m.climb.at(-1))}</b><span>climbed</span></div></div>
    ${newTrack(t)}${araroa.onTramp(t)}${bridges.onTramp(t)}${mystery.onTramp(t)}
    ${runsNow().filter((r) => r.includes(t)).map(runCard).join('')}
    <div class="pick"><button class="go" data-fly>Fly this tramp</button><button class="alt" data-film>Make a video</button></div>
    <button class="alt" data-story>${t.story ? 'The story of this tramp' : 'Tell the story of this tramp'}${share.find('story', t.id) ? ': link is on' : ''}</button>
    ${state.tramps.length > 1 ? '<button class="alt" data-joinask>Join to another recording</button>' : ''}
    ${album.trampPhotos(t)}
    <h3>Legs</h3>${legs.map((l, i) => {
      const g = state.times[legKey(l.from, l.to)];
      return `<div class="leg"><div><span>${esc(l.from)} to ${esc(l.to)}</span><b>${timed ? hrs(l.hours) : ''}</b></div>
        ${timed ? `<div class="bar">${g ? `<i class="d" style="width:${g / max * 100}%"></i>` : ''}<i class="y" style="width:${l.hours / max * 100}%"></i></div>` : ''}
        <small>${l.km.toFixed(1)} km, ${metres(l.climb)} up${g && timed ? `. ${paceNote(l.hours, g)}` : ''}</small>
        <label class="guide"><input type="number" inputmode="decimal" min="0" max="24" step="0.25" data-guide="${i}" value="${g ?? ''}"> guide hours</label></div>`;
    }).join('')}
    <label for="t-name">Name</label><input id="t-name" value="${esc(t.name)}">
    ${t.parts ? `<button class="link" data-split>Separate into ${t.parts.length} recordings</button><br>` : ''}<button class="link danger" data-deltramp>Delete this tramp</button>`;
}
const paceNote = (mine, guide) => {
  const d = mine - guide;
  return Math.abs(d) < 0.08 ? 'Right on guide time' : `${hrs(Math.abs(d))} ${d < 0 ? 'faster' : 'slower'} than guide time`;
};

// ---- Garmin files and backup --------------------------------------------
function garminView() {
  return `<button class="back" data-tab="tramps">All tramps</button><h2>Add a tramp</h2>${ui.msg}<p>Add a tramp from your watch and any hut you passed is bagged with the date.</p>
    <h3>Straight from Garmin</h3>${garmin.view()}
    <h3>From a file</h3>
    <input type="file" id="file" multiple accept=".fit,.gpx,.zip,.json"><label id="drop" for="file"><b>Choose Garmin files</b>or drop them here: FIT, GPX or zip</label>
    <h3>Getting a file from Garmin</h3><ol><li>Open Garmin Connect on the web and pick the activity.</li><li>Open the gear menu and choose Export Original or Export to GPX.</li><li>Add the file here. For a tramp recorded day by day, each day is joined to the one before it.</li></ol>
    ${account.email ? '' : `<h3>Phone and computer</h3><div id="account">${accountView()}</div>`}
    <button class="link" data-settings="first">Sign-in, backup and other settings</button>`;
}
const garmin = createGarmin({
  esc, plural, when, hrs, isoDay, places, account, toast, state: () => state, call: callGarmin, read: readRecording, add: (recs, notes) => addRecordings(recs, notes),
});
const watchApp = createWatch({ esc, plural, account, toast, call: callWatch, make: watchRoute, choices: watchChoices });
const SYNC = { '': 'Signed in.', paused: 'Low battery mode has paused syncing. Changes are saved here and will sync when you turn it off.', renewing: 'Back online. Your changes are saved here and will sync in a minute or so.', busy: 'Syncing…', ok: 'Everything is up to date.', offline: 'You are offline. Changes are saved here and will sync when you are back in reception.', error: 'The last sync did not work. Your changes are safe on this device.' };
function accountView() {
  if (account.email) return `<p>Signed in as ${esc(account.email)}. <span role="status">${SYNC[account.status]}</span></p><button class="alt" data-sync>Sync now</button><button class="link" data-signout>Sign out</button>`;
  return `<p>Sign in on each device and your huts, plans, tramps, photos and track notes stay the same on all of them.</p>
    <button class="google" data-signin><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z"/><path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.8 24c0-1.6.3-3.2.7-4.6l-8-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z"/></svg>Continue with Google</button>`;
}
let garminFor = '';
function synced(recordChanged) {
  if ($('account')) $('account').innerHTML = accountView();
  if ($('notify')) $('notify').innerHTML = notify.view();
  tellSettings();
  if (account.email !== garminFor) { garminFor = account.email; garmin.refresh(); }
  if (account.status === 'ok') { share.refresh(); give.refresh(); notify.check(); if (onWifi()) saveMine(); }
  if (account.status === 'ok') welcome(); // signed in, and there turned out to be nothing in the record
  if (account.status === 'ok') garmin.quietly(); // once the tramps added on other devices are here
  album.refresh();
  if (!recordChanged) return;
  rerouted();
  const { peek, pin } = ui.open ?? {}, tramp = ui.open?.tramp ?? ui.open?.story ?? ui.open?.joining?.t, plan = peek ? null : openPlan(); // a suggestion being looked at is not in the record yet
  if ((plan && !state.plans.includes(plan)) || (tramp && !state.tramps.includes(tramp)) || (pin && !state.pins.includes(pin)) || (ui.open?.end?.own && !places.includes(ui.open.end)) || (ui.open?.camp?.own && !camps.includes(ui.open.camp))) { if (flying) endFly(); return go(null); }
  if (!$('body').contains(document.activeElement)) draw(); // never redraw under someone's typing
  else { album.drawMarks(look.photos); pins.drawMarks(look.pins, look.huntpins); show('paintHuts', isBagged, ui.open?.hut?.id ?? null); }
}
async function addFiles(files) {
  const recs = [], notes = [];
  let restored = null;
  if (ui.open?.groutes && !files.some((f) => /\.json$/i.test(f.name))) return addRoutes(files);
  for (const f of files) {
    try {
      if (/\.json$/i.test(f.name)) restored = restore(await f.text(), hutIds);
      else recs.push(...await readRecording(f.name, await f.arrayBuffer()));
    } catch (e) { notes.push(`${f.name}: ${e.message}`); }
  }
  if (restored) rerouted();
  const routes = recs.filter((r) => r.guided), walked = recs.filter((r) => !r.guided); // a route to follow is not a tramp, and must not bag its huts
  if (routes.length && !walked.length && !restored) return takeRoutes(routes, notes);
  if (routes.length) { guided.add(guided.split(routes), notes); notes.push(`${plural(routes.length, 'guided route')} read. They are under Guided routes on the Plan tab.`); }
  await addRecordings(walked, notes, restored);
}
/** Adds recordings as tramps and bags the huts they passed. notes are things to tell the person. */
async function addRecordings(recs, notes, restored = null) {
  let added = null;
  const bagged = [], news = [], had = medals(), spots = new Set(mystery.found().keys());
  const fresh = recs.filter((r) => { const had = state.tramps.some((t) => isIn(t, r)); if (had) notes.push(`${r.name}: already added.`); return !had; });
  for (const r of joinDays(fresh)) {
    const region = sheetOf(r.points);
    if (!region) { notes.push(`${r.name}: this track is not near any of the areas on this site.`); continue; }
    const start = r.points[0][3];
    for (const v of hutVisits(r.points, hutsAlong(r.points))) {
      const s = r.points[v.at][3], date = s ? isoDay(new Date(s * 1000)) : '';
      const old = state.visits[v.hut.id];
      if (!old) { state.visits[v.hut.id] = { date, note: '' }; bagged.push(v.hut); } else if (!old.date) old.date = date;
    }
    const points = thin(r.points);
    added = { id: newId(), name: r.name, region, date: start ? isoDay(new Date(start * 1000)) : '', points };
    state.tramps.push(added); news.push(added);
  }
  // A day that carries on from a tramp already here is joined to it, as it would be if they came in together.
  for (const run of trips(state.tramps, sleeps(), CLOSE)) {
    if (!run.some((t) => news.includes(t)) || run.some((t) => share.find('story', t.id))) continue;
    const t = joinTramps(run);
    if (run.includes(added)) added = t;
    if (run.some((x) => !news.includes(x))) toast('Joined to the days before', `${t.name}, ${spanOf(t)}`);
  }
  if (added || restored) keep();
  if (restored) notes.unshift(`Loaded ${plural(restored.huts, 'bagged hut')}, ${plural(restored.plans, 'plan')} and ${plural(restored.tramps, 'tramp')}${restored.pins ? `, with ${plural(restored.pins, 'track note')}` : ''}${restored.birds ? ` and ${plural(restored.birds, 'bird')} met` : ''}${restored.plants ? ` and ${plural(restored.plants, 'plant')} found` : ''}${restored.falls ? `, and ${plural(restored.falls, 'waterfall')} visited` : ''}${restored.dips ? `, and ${plural(restored.dips, 'hot spring or swimming spot')} visited` : ''}${restored.caves ? `, and ${plural(restored.caves, 'glowworm spot or cave')} visited` : ''}${restored.coast ? `, and ${plural(restored.coast, 'visit')} to lighthouses and wrecks` : ''}${restored.relics ? `, and ${plural(restored.relics, 'old mine or tramway')} visited` : ''}${restored.trees ? `, and ${plural(restored.trees, 'giant tree')} visited` : ''}${restored.bridges ? `, and ${plural(restored.bridges, 'bridge')} crossed` : ''}${restored.people ? `, and ${restored.people} saved email ${restored.people === 1 ? 'address' : 'addresses'}` : ''}${restored.guides ? `. Also ${plural(restored.guides, 'guided route')}` : ''}.`);
  if (added && !notes.length) {
    await goThere(added);
    go({ tramp: added }, 'tramps');
    show('frame', added.points);
  } else {
    if (added) notes.unshift(`Added ${plural(news.length, 'tramp')}.`);
    const stay = ui.open?.settings === 'backup';
    go(stay ? ui.open : null, stay ? ui.tab : 'garmin');
    ui.msg = `<div class="msg" role="status">${notes.map((n) => `<p>${esc(n)}</p>`).join('')}</div>`;
    draw();
  }
  if (bagged.length) toast(`${plural(bagged.length, 'hut')} bagged`, bagged.map((h) => h.name).join(', '));
  const uncovered = mystery.tell(spots, bagged.length ? 3600 : 0);
  cheer(had, (bagged.length ? 3600 : 800) + (uncovered ? 3600 : 0));
}
const saveBackup = () => download(new Blob([backup()], { type: 'application/json' }), `hut-record-${isoDay(new Date())}.json`);
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ---- Topo map ------------------------------------------------------------
/** Opens the hut list ready to type in, from the button on the map. Whatever else sits above the list steps aside. */
function findHut() {
  menu.close(); birds.hush();
  Object.assign(ui, { open: null, tab: 'huts', filter: 'all', find: '', finding: true, msg: '' });
  draw(); drawLines();
  $('body').scrollTop = 0;
  if (innerWidth <= 760) snap(stops()[2]);
  $('find').focus({ preventScroll: true }); // in the same tap, or a phone keeps its keyboard down
}
$('seek').onclick = findHut;
/** Opens a hut from a list, on its own area's map. */
async function openHut(h) {
  if (ui.finding && innerWidth <= 760) snap(stops()[1]); // so the map can be seen going there
  const away = h.region !== ui.region;
  if (away || ui.gap) { ui.region = h.region; ui.gap = null; ui.find = ''; }
  go({ hut: h }, 'huts');
  if (away) await setRegion(h.region);
  if (ui.open?.hut === h) show('focus', h.lat, h.lon);
}
const pickHut = (h) => { if (placer.isPlacing()) return placer.choose(h); go({ hut: h }, 'huts'); show('focus', h.lat, h.lon); };
// On the maps, a tap while a plan is open is for the plan.
const tapHut = (h) => { if (placer.isPlacing() || !picker.tap(h)) pickHut(h); };
const tapEnd = (end) => { if (placer.isPlacing() || !picker.tap(end, true)) pickEnd(end); };
const tapCamp = (camp) => { if (placer.isPlacing() || (camp.closed && !picker.isOn()) || !picker.tap(camp, false, true)) pickCamp(camp); };
const megabytes = (n) => (n < 995e6 ? `${Math.round(n / 1e6)} MB` : `${(n / 1e9).toFixed(1)} GB`);
let saveTrouble = '';
/** How the 3D maps, tracks and paintings of the kept areas are coming along, or nothing once they are all here. */
function picturesKept() {
  countUp();
  const list = keptSheets().map((id) => filesIn[id]).filter(Boolean), have = list.reduce((n, f) => n + f.have, 0), total = list.reduce((n, f) => n + f.total, 0);
  return total - have > 5e5 ? `<p role="status">3D maps, tracks and paintings: ${megabytes(have)} of ${megabytes(total)} saved.</p>${savingFiles() ? '' : '<button class="alt" data-toposave>Carry on saving</button>'}` : '';
}
/** What to do while something is being saved. */
const stayNote = () => `<p><small>${'wakeLock' in navigator && !low.on ? 'Keep this page open. The screen stays on until it is done.' : 'Keep this page open and the screen on.'} If you leave, it carries on when you come back.</small></p>`;
const topoSaveView = () => topoKept() + picturesKept() + (seenSize() < 5e5 ? '' : `<p style="margin-top:16px">Topo you have looked at in other areas is kept too (${megabytes(seenSize())}), so it opens again without a download. It stays until you clear it. Only if this device runs out of room do the parts you looked at longest ago go.</p><button class="link" data-toposeen>Clear it</button>`);
function topoKept() {
  const { have, total } = packs.progress(keptMaps()), n = keptSheets().length;
  if (!n) return '<p>No areas are set to be saved on this device.</p>';
  if (!packs.wants(keptMaps())) return `<p role="status">Topo maps for ${n === 1 ? areaName(keptSheets()[0]) : `${n} areas`} are saved on this device (${megabytes(total)}). They work with no reception.</p>`;
  if (packs.saving()) return `<p role="status">${packs.waiting() ? 'Waiting for the connection. Topo maps saved so far' : 'Saving topo maps'}: ${megabytes(have)} of ${megabytes(total)}</p><div class="bar"><i class="y" style="width:${have / total * 100}%"></i></div>${stayNote()}<button class="link" data-topopause>Pause</button>`;
  return `<p>${saveTrouble || (low.on && 'Low battery mode has paused this. It carries on when you turn that off, or now if you ask.') || 'Save the maps for the areas you keep on this device, so they work with no reception.'}</p><button class="alt" data-toposave>${have ? 'Carry on saving' : 'Save topo maps'} (${megabytes(total - have)})</button>`;
}
let drawnAt = 0, drawing = 0;
/** Brings the figures for what is saved up to date, a few times a second at most, as files can arrive much faster than that. */
function drawSaving() {
  clearTimeout(drawing);
  const wait = drawnAt + 250 - performance.now();
  if (wait > 0) { drawing = setTimeout(drawSaving, wait); return; }
  drawnAt = performance.now();
  stayAwake();
  if ($('allsave')) $('allsave').innerHTML = allSaveView();
  if ($('toposave')) $('toposave').innerHTML = topoSaveView();
  if ($('oldsave')) $('oldsave').innerHTML = oldSaveView();
  tellSettings();
  for (const el of document.querySelectorAll('[data-saved]')) el.textContent = savedNote(el.dataset.saved);
}
let awake = null; // keeps the screen on, as a phone stops a page's downloads when it goes dark
async function stayAwake() {
  const want = !low.on && !document.hidden && (ui.open?.settings === 'downloads' || !!ui.open?.ready) && ((packs?.saving() && !packs.waiting()) || savingFiles());
  if (!want) { awake?.then((lock) => lock?.release()); awake = null; return; }
  awake ??= Promise.resolve(navigator.wakeLock?.request('screen')).then((lock) => { lock?.addEventListener('release', () => { awake = null; }); return lock; }, () => null); // refused when the battery is low
}
/** What to say of a download that stopped, or nothing if it was paused. */
const troubleOf = (e) => (!e || e.name === 'AbortError' ? '' : e.name === 'QuotaExceededError' ? 'There is no room left for more maps on this device. What has arrived so far is kept.' : 'Saving stopped. What has arrived so far is kept.');
/** Saves the topo maps, and the 3D maps and paintings beside them. With `patient` it waits out a lost connection. */
const savePictures = () => saveFiles(drawSaving).catch(() => {}).then(countFiles).then((s) => { filesIn = s; drawSaving(); }, () => {}); // counted again, as some are kept by being looked at
async function saveTopo(onProgress = () => {}, patient = false, wanted = mapsWanted) {
  saveTrouble = '';
  const job = packs.saveAll(() => { drawSaving(); onProgress(); }, wanted, patient);
  drawSaving();
  const [topoDone] = await Promise.allSettled([job, savePictures(), saveMine()]), e = topoDone.reason;
  saveTrouble = troubleOf(e);
  drawSaving();
}
const flat = () => document.body.classList.contains('topo');
/** The map in view travels to this device's position. The other one only marks it. */
function showHere(fix, go) {
  map?.setHere(fix, gps.follow && !flat(), go && !flat());
  topo?.setHere(fix, gps.follow && flat(), go && flat());
  drawLowBar();
}
/** Whether anyone can see where they are: the map isn't under the panel or another page, or Today is telling them. */
const mapInView = () => !document.hidden && (!!ui.open?.today || innerWidth > 760 || $('panel').offsetHeight < innerHeight * 0.8);
const gps = createGps({ onFix: (fix, go) => { showHere(fix, go); mystery.walk(fix); }, onState: gpsChanged, inView: mapInView });
$('gps').onclick = () => gps.press();
function gpsChanged({ on, follow, error }) {
  $('gps').setAttribute('aria-pressed', on);
  $('gps').classList.toggle('follow', follow);
  drawLowBar();
  if (error) toast('No position', error);
}
let seen = []; // the areas on the topo map that are still to load
/** Loads the tracks of the areas in view one at a time, so the map stays smooth. */
async function loadSeen(ids) {
  seeLand(ids); seeSignal(ids); seeIce(ids);
  const busy = seen.length > 0;
  seen = ids.filter((id) => !networks[id]);
  if (busy) return;
  while (seen.length) { const id = seen[0]; await need(id).catch(() => {}); seen = seen.filter((x) => x !== id); }
}
async function setTopo(on) {
  if (low.on && packs) on = true; // the only map there is in low battery mode
  if (on && !topo) {
    const { createTopo } = await import('./topo.js');
    topo = createTopo({ box: $('topomap'), panel: $('panel'), icon: HUT, onTap: tapGround, onHover: lineUnder, onLook: lookedAt, onTramp: pickTramp, onTrack: (tap) => !placer.isPlacing() && (picker.track(tap) || pickPlanned(tap)), onPick: tapHut, onEnd: tapEnd, onCamp: tapCamp, onTide: pickTide, onName: pickName, onFall: pickFall, onDip: pickDip, onBridge: pickBridge, onCave: pickCave, onCoast: pickCoast, onRelic: pickRelic, onLost: pickLost, onKorero: pickKorero, onStep: pickStep, onWreck: pickWreck, onTree: pickTree, onStrange: pickStrange, onSecret: pickSecret, onTrout: pickTrout, onDrag: () => gps.loose(), onMove: rested, onTurn: (a) => { $('north').hidden = !a; $('north').firstElementChild.style.transform = `rotate(${a}rad)`; }, onPhotos: (ids) => album.look(ids, ids[0]), onPins: pins.pick, setThumb: album.setThumb });
    topo.setHuts(huts);
    drawRoutes();
    topo.setPlanning(openPlan() ? [] : null);
    drawEnds(); drawCamps(); drawLand(); drawSignal(); iceAge.changed(); names.drawMarks(); waters.drawMarks(); falls.drawMarks(); dips.drawMarks(); bridges.drawMarks(); caves.drawMarks(); coast.drawMarks(); relics.drawMarks(); lost.drawMarks(); korero.drawMarks(); explorers.drawMarks(); steep.drawMarks(true); wrecks.drawMarks(); trees.drawMarks(); strange.drawMarks(); mystery.drawMarks(true); trout.drawMarks(); tides.drawMarks(); drawGuided();
    album.redrawMarks(); pins.redrawMarks();
    album.drawMarks(look.photos); pins.drawMarks(look.pins, look.huntpins);
  }
  document.body.classList.toggle('topo', on);
  map?.wake();
  $('topo').setAttribute('aria-pressed', on);
  oldButton();
  if (!on) return showHere(gps.here, gps.follow);
  if (innerWidth <= 760 && !(low.on && ui.open?.sos)) snap(stops()[0]); // low battery mode brings this map up by itself, and must not put the emergency guide away
  topo.resize();
  const following = gps.follow && gps.here;
  const spot = isGap(hereId()) && map?.middle();
  if (!following) topo.setRegion(hereId());
  if (!following && spot && spot.wide < 60000 && onMap(hereId(), spot.lat, spot.lon)) topo.focus(spot.lat, spot.lon);
  const { hut = ui.open?.camp ?? ui.open?.name ?? ui.open?.lost ?? ui.open?.korero ?? ui.open?.water ?? ui.open?.wreck ?? open?.wreck ?? ui.open?.tree ?? ui.open?.strange, plan, tramp } = ui.open ?? {}, at = plan ? planLines(plan).flatMap((x) => [[x.from.lat, x.from.lon], [x.to.lat, x.to.lon]]) : tramp?.points ?? ui.open?.walk?.lines.flat() ?? ui.open?.journey?.points ?? ui.open?.stage?.points ?? guided.find(ui.open?.groute)?.points ?? footPoints(ui.open?.footprint);
  if (hut && !following) topo.focus(hut.lat, hut.lon); else if (at?.length && !following) topo.frame(at);
  drawLines();
  topo.paintHuts(isBagged, ui.open?.hut?.id ?? null);
  showHere(gps.here, gps.follow);
}
/** The slider over the topo map. It steps aside with the button, and when the topo map closes. */
function oldButton(on = false) {
  $('old').hidden = !look.old;
  $('old').setAttribute('aria-pressed', !!topo?.old.toggle(on && flat() && !$('old').hidden));
}
$('old').onclick = () => oldButton(!topo?.old.isOn());
async function startTopo() {
  keepOld(look.old);
  packs = await import('./packs.js');
  if (!await packs.openPacks()) { packs = null; return; }
  $('topo').hidden = false;
  $('topo').onclick = () => {
    const c = flat() && isGap(hereId()) ? topo.inSight() : null;
    setTopo(!flat());
    if (c && c.wide < 60000 && !ui.open) map?.focus(c.lat, c.lon); // the 3D map opens at the same place
  };
  if (ui.open?.settings) draw();
  mapUp.then(autoTopo);
  addEventListener('online', backAgain);
  addEventListener('pageshow', (e) => { if (e.persisted) backAgain(); });
  document.addEventListener('visibilitychange', backAgain);
}
// The maps save by themselves on every device, and carry on when reception comes back. On mobile data, or with data saving on, they wait to be asked.
const onWifi = () => { const net = navigator.connection; return navigator.onLine && net?.type !== 'cellular' && !net?.saveData; };
let paused = false; // someone pressed Pause, so nothing starts again by itself while the site is open
function autoTopo() {
  if (!packs || paused || low.on || !onWifi()) return;
  if (packs.wants(allMaps()) && !packs.saving()) saveTopo(undefined, true); else { savePictures(); saveMine(); }
}
/** Downloads stop when a phone sleeps or shows another app. They carry on as soon as it is back. */
function backAgain() {
  if (document.hidden) return;
  if (!low.on) { packs?.nudge(); nudgeFiles(); }
  autoTopo();
  drawSaving();
}

/** Old maps are saved with the rest of an area, and taken off this device when they are turned off. */
async function switchOld() {
  const before = allMaps();
  keepOld(look.old);
  if (!look.old) keepEveryOld(false);
  oldButton();
  if (look.old) autoTopo(); else { packs?.pauseSaving(); await dropSpare(before); }
  drawSaving();
}

// ---- All of New Zealand ----------------------------------------------------
let filesIn = {}; // the paintings, 3D map and tracks of each area, as { have, total } in bytes
const sizeOf = (id) => packsOf(id).reduce((n, k) => n + (packs?.sizeOf(k) ?? 0), filesIn[id]?.total ?? 0);
const leftToKeep = () => (countUp(), SHEETS).reduce((n, r) => n + (isKept(r.id) ? 0 : sizeOf(r.id)), 0);
let counted = null;
/** Looks up which of the areas' files are here. It is only done once something needs to say so. */
const countUp = () => { counted ??= countFiles().then((s) => { filesIn = s; if (ui.open?.areas || ui.open?.settings === 'downloads') draw(); else drawSaving(); }, () => { counted = null; }); };
function savedNote(id) {
  countUp();
  if (!isKept(id)) return sizeOf(id) ? megabytes(sizeOf(id)) : '';
  const topo = packs?.progress(packsOf(id)) ?? { have: 0, total: 0 }, files = filesIn[id] ?? { have: 0, total: 0 }, have = topo.have + files.have, total = topo.total + files.total;
  if (total && have >= total) return 'Saved';
  return have ? `${Math.floor(have / total * 100)}% saved` : 'Waiting to save';
}
const areasPage = () => areasView({ esc, plural, huts, isBagged, isKept, savedNote, here: ui.gap ?? ui.region, trouble: saveTrouble, all: leftToKeep(), left: Object.values(filesIn).length > 0 && !!packs && SHEETS.some((r) => savedNote(r.id) !== 'Saved') });
/** Keeps areas on this device, or takes them off it. */
async function keepArea(ids, on) {
  if (on && ids.length > 1) {
    const { quota = Infinity, usage = 0 } = await navigator.storage?.estimate?.().catch(() => ({})) ?? {}, wanted = ids.filter((id) => !isKept(id)).reduce((n, id) => n + sizeOf(id), 0);
    if (wanted > quota - usage) return toast('Not enough room', `All of New Zealand needs ${megabytes(wanted)} more, and this browser can give ${megabytes(quota - usage)}. Save the areas you need one at a time.`);
    if (!confirm(`Save every area on this device? It is a download of ${megabytes(wanted)}, so use Wi-Fi.`)) return;
  }
  if (!on && !confirm(`Take ${areaName(ids[0])} off this device? Your huts and plans stay, and you can save it again.`)) return;
  const at = $('body').scrollTop;
  const before = keptMaps();
  keepAreas(ids, on);
  draw(); $('body').scrollTop = at;
  $('body').querySelector(`[data-keep="${ids[0]}"]`)?.focus({ preventScroll: true });
  if (on) { navigator.storage?.persist?.().catch(() => {}); if (packs) await saveTopo(undefined, true); else await saveFiles().catch(() => {}); } else { await dropSpare(before); await dropFiles(ids[0]); }
  drawSaving();
}

// ---- Picking a plan's stops on the map --------------------------------------
const picker = createPicker({
  esc, hrs, plan: () => (ui.open?.plan?.done ? undefined : ui.open?.plan), need, areaName, setHeight: (h) => setHeight(h),
  near: (region) => nearPlaces(region).filter((p) => !p.camp || !p.closed),
  hoursOf: planHours, noTrack, net: (region) => networks[region], placeId: (name, region) => findPlace(name, nearPlaces(region))?.id, pace: () => myPace() ?? 1, metres,
  changed() { keep(); redrawHere(); drawLines(); },
  turned() { show('tell'); drawEnds(); if (!look.camps) drawCamps(); show('resize'); },
});

// ---- Photos --------------------------------------------------------------
const placer = createPlacer({
  ui, toast, inSight,
  topoMap: async () => {
    if (!packs) return null;
    if (!document.body.classList.contains('topo')) await setTopo(true);
    return { ...topo, leave: (stay) => { if (stay) topo.resize(); else setTopo(false); } };
  },
});

const album = createAlbum({ esc, plural, when, huts, guides: guided.list, ui, keep, draw, go, toast, show, placer, setRegion, fallName: (key) => falls.nameOf(key), dipName: (key) => dips.nameOf(key), bridgeName: (key) => bridges.nameOf(key), caveName: (key) => caves.nameOf(key), coastName: (key) => coast.nameOf(key), relicName: (key) => relics.nameOf(key), treeName: (key) => trees.nameOf(key) });

const birds = createBirds({ esc, plural, when, isoDay, huts, ui, keep, go, toast, look, areaName, here: () => gps.here });
$('spot').onclick = () => birds.openSpot();
const plants = createPlants({ esc, plural, when, isoDay, huts, ui, keep, go, toast, look, areaName, here: () => gps.here });
$('leaf').onclick = () => plants.openLeaf();

// ---- Track notes -----------------------------------------------------------
const pins = createPins({
  esc, plural, when, isoDay, huts, ui, keep, draw, go, toast, show, placer, album, setRegion, look,
  celebrate: (change) => { const had = medals(); change(); cheer(had, 3600); },
  plansPast: (pin) => notDone(state.plans).filter((p) => metOn(p).some((x) => x.pin === pin)).map(planCard).join(''),
});
const ownEnds = createOwnEnds({ esc, ui, places, keep, go, toast, show, placer, openEnd: pickEnd, openCamp: pickCamp, startAt: startPlanAt, stopAt: stopPlanAt, signs: { roadend: SIGN, campsite: TENT }, changed: rerouted,
  plansAt: (spot) => state.plans.filter((p) => findPlace(spot.name, nearPlaces(p.region)) === spot),
  joined: (spot) => !networks[spot.region] || networks[spot.region].places[spot.id] !== undefined, // not known until its tracks are here
});
$('pins').onclick = () => go({ pins: true, near: ui.open?.hut });
$('hunts').onclick = () => go({ huntlog: true });

// ---- Place name stories ----------------------------------------------------
const names = createNames({ esc, plural, metres, huts, areaName, ui, look, go, show, redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); }, isFall: (ref) => falls.has(ref) });
const pickName = (s) => { if (!placer.isPlacing()) names.pick(s); };

const waters = createWaters({ look, show });
// ---- Waterfalls ------------------------------------------------------------
const falls = createFalls({
  esc, plural, metres, when, huts, ui, look, keep, go, show, toast, redrawHere, areaName, here: hereId, tramps: () => state.tramps, card: (t) => trampCard(t), photos: album.fallPhotos, storyOf: (f) => names.ofRef(f.ref),
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (f) => (f.region && !onMap(hereId(), f.lat, f.lon) ? goThere({ region: f.region }) : null),
});
const pickFall = (f) => { if (!placer.isPlacing()) falls.pick(f); };

// ---- Tides -----------------------------------------------------------------
const tides = createTides({
  esc, plural, ui, look, go, show, redrawHere, here: hereId, middle: () => inSight(), legsOf: (p) => planLegs(p).map((l) => ({ ...l, hours: hoursOfLeg(l) })),
  redraw: () => { if (ui.open?.tides) redrawHere(); },
  goTo: (c) => { const at = SHEETS.find((r) => onMap(r.id, c.lat, c.lon)); return at && !onMap(hereId(), c.lat, c.lon) ? goThere({ region: at.id }) : null; },
  onLoaded: () => { const p = ui.open?.plan; if (p && $('p-pins')) drawAlong(p); else if (ui.open?.hut || ui.open?.walk || ui.open?.today) redrawHere(); },
});
const pickTide = (c) => { if (!placer.isPlacing()) tides.pick(c); };

// ---- Hot springs and swimming spots ----------------------------------------
const thenNow = createThen({ esc, look, photos: () => state.photos, atHut: album.atHut, add: album.add, day: photoDay, keep, redraw: draw, toast, fullPicture, box: $('same') });
const dips = createDips({
  esc, plural, metres, when, huts, ui, look, keep, go, show, toast, redrawHere, areaName, here: hereId, tramps: () => state.tramps, card: (t) => trampCard(t), photos: album.dipPhotos,
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (d) => (d.region && !onMap(hereId(), d.lat, d.lon) ? goThere({ region: d.region }) : null),
});
const pickDip = (d) => { if (!placer.isPlacing()) dips.pick(d); };

// ---- Glowworms and easy caves ----------------------------------------------
const caves = createCaves({
  esc, plural, metres, when, isoDay, huts, ui, look, keep, go, show, toast, redrawHere, areaName, here: hereId, tramps: () => state.tramps, card: (t) => trampCard(t), photos: album.cavePhotos,
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (c) => (c.region && !onMap(hereId(), c.lat, c.lon) ? goThere({ region: c.region }) : null),
});
const pickCave = (c) => { if (!placer.isPlacing()) caves.pick(c); };

// ---- Lighthouses and shipwrecks --------------------------------------------
const coast = createCoast({
  esc, plural, when, huts, ui, look, keep, go, show, toast, redrawHere, areaName, here: hereId, tides: () => tides, tramps: () => state.tramps, card: (t) => trampCard(t), photos: album.coastPhotos,
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (c) => (c.region && !onMap(hereId(), c.lat, c.lon) ? goThere({ region: c.region }) : null),
});
const pickCoast = (c) => { if (!placer.isPlacing()) coast.pick(c); };

// ---- Old tramways, gold diggings and mines ---------------------------------
const relics = createRelics({
  esc, plural, metres, when, huts, ui, look, keep, go, show, toast, redrawHere, areaName, here: hereId, tramps: () => state.tramps, card: (t) => trampCard(t), photos: album.relicPhotos,
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (d) => (d.region && !onMap(hereId(), d.lat, d.lon) ? goThere({ region: d.region }) : null),
});
const pickRelic = (d) => { if (!placer.isPlacing()) relics.pick(d); };

// ---- Giant and famous trees ------------------------------------------------
const trees = createTrees({
  esc, plural, metres, when, huts, ui, look, keep, go, show, toast, redrawHere, areaName, middle: () => inSight(), tramps: () => state.tramps, card: (t) => trampCard(t), photos: album.treePhotos,
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (t) => (t.region && !onMap(hereId(), t.lat, t.lon) ? goThere({ region: t.region }) : null),
});
const pickTree = (t) => { if (!placer.isPlacing()) trees.pick(t); };

// ---- Swingbridges and cableways --------------------------------------------
const bridges = createBridges({
  esc, plural, metres, when, huts, ui, look, keep, go, show, toast, redrawHere, areaName, here: hereId, tramps: () => state.tramps, card: (t) => trampCard(t), photos: album.bridgePhotos, alerts: (b) => alerts.atSpot(b),
  celebrate: (change) => { const had = medals(); change(); cheer(had, 3600); },
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (b) => (b.region && !onMap(hereId(), b.lat, b.lon) ? goThere({ region: b.region }) : null),
});
const pickBridge = (b) => { if (!placer.isPlacing()) bridges.pick(b); };

// ---- Lost huts -------------------------------------------------------------
const lost = createLost({
  esc, plural, huts, ui, look, go, show, redrawHere, areaName, here: hereId, seeOld,
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (h) => (h.region && !onMap(hereId(), h.lat, h.lon) ? goThere({ region: h.region }) : null),
});
const pickLost = (h) => { if (!placer.isPlacing()) lost.pick(h); };

// ---- Māori stories of the land ---------------------------------------------
const korero = createKorero({
  esc, plural, huts, ui, look, go, show, areaName, here: hereId,
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (s) => { const at = SHEETS.find((r) => onMap(r.id, s.lat, s.lon)); return at && !onMap(hereId(), s.lat, s.lon) ? goThere({ region: at.id }) : null; },
});
const pickKorero = (s) => { if (!placer.isPlacing()) korero.pick(s); };

// ---- Ghosts and strange tales ----------------------------------------------
const strange = createStrange({
  esc, plural, huts, ui, look, go, show, redrawHere, areaName, here: hereId,
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (s) => (s.region && !onMap(hereId(), s.lat, s.lon) ? goThere({ region: s.region }) : null),
});
const pickStrange = (s) => { if (!placer.isPlacing()) strange.pick(s); };

// ---- Mystery spots ---------------------------------------------------------
const mystery = createMystery({
  esc, plural, metres, when, isoDay, huts, ui, look, keep, go, show, toast, redrawHere, areaName, here: hereId, tramps: () => state.tramps, card: (t) => trampCard(t), busy: () => placer.isPlacing(),
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (s) => (!onMap(hereId(), s.lat, s.lon) ? goThere({ region: s.region }) : null),
});
const pickSecret = (s) => { if (!placer.isPlacing()) mystery.pick(s); };
// ---- Plane wrecks ----------------------------------------------------------
const wrecks = createWrecks({
  esc, plural, huts, ui, look, go, show, areaName, here: hereId,
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (w) => (w.region && !onMap(hereId(), w.lat, w.lon) ? goThere({ region: w.region }) : null),
});
const pickWreck = (w) => { if (!placer.isPlacing()) wrecks.pick(w); };

// ---- Trout near huts -------------------------------------------------------
const trout = createTrout({
  esc, plural, huts, ui, look, go, show, redrawHere, areaName, here: hereId,
  redraw: () => { if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) redrawHere(); },
  goTo: (t) => (!onMap(hereId(), t.lat, t.lon) ? goThere({ region: t.region }) : null),
});
const pickTrout = (t) => { if (!placer.isPlacing()) trout.pick(t); };
/** Opens the topo map at a place, with an old map slid over it. */
async function seeOld(at, year) {
  if (!packs) return toast('No topo map here', 'This browser can\'t keep maps, so old maps can\'t be shown.');
  if (!look.old) { setLook('old', true); keepOld(true); }
  await setTopo(true);
  topo.old.pick(year, 0.8); // so the hut is on the old side of the line
  oldButton(true);
  topo.focus(at.lat, at.lon);
}

// ---- Day walks -------------------------------------------------------------
const walks = createWalks({
  esc, plural, kms, ui, go, alerts, tides: () => tides, tramps: () => state.tramps, factsOf: walkOf, card: (t) => trampCard(t, nameOfTramp(t)),
  redraw: () => { if (document.activeElement?.id !== 'find') redrawHere(); },
  origin: () => { const me = gps.follow && gps.here, c = me || inSight(); return { lat: c.lat, lon: c.lon, me: !!me }; },
  nameAt: ({ lat, lon }) => placeAt(placeNames, lat, lon)?.name ?? '',
});
/** Opens a day walk's page, with its line on the map. */
async function openWalk(d) {
  if (!walks.press(d) || !ui.open?.walk) return;
  const w = ui.open.walk, region = walks.regionOfWalk(w);
  if (region) await goThere({ region });
  if (ui.open?.walk === w) { drawLines(); show('frame', w.lines.flat()); }
}

// ---- A tapped track --------------------------------------------------------
const trackPage = createTrackPage({
  esc, kms, hrs, metres, ui, networks, huts, places, walks, alerts: () => alerts, pace: () => myPace(),
  walked: (region, parts) => { const net = networks[region], w = walkedOf(net, recordings()); return parts.reduce((n, i) => n + w.lines[i].done.reduce((m, piece) => m + lineKm(piece), 0), 0); },
});
const lineKm = (points) => points.reduce((n, p, i) => n + (i ? distance(points[i - 1][0], points[i - 1][1], p[0], p[1]) : 0), 0) / 1000;
/** Opens the page of a track, from the button in the words that a tap on it gives. */
async function openPath(at) {
  const [region, line] = at.split('|'), t = trackPage.find(region, +line);
  if (!t) return;
  show('tell');
  await goThere({ region });
  go({ path: t }, 'huts');
  show('frame', trackPage.points(t).flat());
}

// ---- Follow the explorers --------------------------------------------------
const explorers = createExplorers({
  esc, kms, ui, look, go, show, areaName, here: hereId, drawLines: () => drawLines(), goThere: (j) => goThere(j), fly: (j) => flyJourney(j),
  redraw: () => { if (ui.open?.journeys) redrawHere(); },
});

// ---- Te Araroa -------------------------------------------------------------
const araroa = createAraroa({
  esc, plural, kms, ui, look, go, show, drawLines, flat, goThere: (t) => goThere(t), here: hereId, tramps: () => state.tramps, card: (t, more) => trampCard(t, more),
  redraw: () => { // only where it shows: a file being chosen on the Garmin page would be lost
    if (ui.open ? !(ui.open.araroa || ui.open.tramp) : ui.tab !== 'explore') return;
    if (!$('body').contains(document.activeElement) || document.activeElement.closest('button')) { redrawHere(); if (ui.open?.araroa) drawLines(); }
  },
});

// ---- Flyby ---------------------------------------------------------------
let flying = null;
const SPEEDS = { '1×': 1, '2×': 2, '4×': 4 };
const HILLS = '<path d="{d}L1000 96L0 96Z" class="fillp"/><path d="{d}" fill="none" class="linep" stroke-width="2" vector-effect="non-scaling-stroke"/>';
const hills = (d) => HILLS.replaceAll('{d}', d);
/** Moves the slider and the play button along with a flight. */
function flownTo(at, playing) {
  $('scrub').value = at * 1000;
  $('pnow').setAttribute('d', `M${at * 1000} 0V96`);
  $('play').innerHTML = playing ? PAUSE : PLAY;
  $('play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
}
/** Where each day of a tramp starts, with the words to show during it. */
const dayLines = (t) => daysIn(t).map(({ i, date }, k, all) => ({ i, line: all.length > 1 ? `Day ${k + 1} of ${all.length}, ${when(date)}` : when(date) }));
function startFly(t) {
  if (needs3d()) return;
  setTopo(false);
  const { m, visits } = facts(t), all = look.flyshots ? along(t.points, m.km, album.onTramp(t)) : [];
  const secs = flySecs(m.km.at(-1), all.length), shots = timetable(all, secs);
  const pr = profile(t.points, m.km, 1000, 96), days = dayLines(t);
  flying = { t, last: -1, shot: null, urls: new Map(), made: [] };
  document.body.classList.add('fly');
  $('h-name').textContent = t.name;
  $('h-hrbox').hidden = !t.points.some((p) => p[4]);
  $('h-t').nextElementSibling.textContent = 'moving';
  $('speed').textContent = '1×';
  $('psvg').setAttribute('viewBox', '0 0 1000 96');
  $('psvg').innerHTML = hills(pr.d)
    + visits.map((v) => { const x = m.km[v.at] / m.km.at(-1) * 1000; return `<path d="M${x} 0V96" stroke="#f2622e" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`; }).join('')
    + shots.map((s) => `<path d="M${s.at * 1000} 0V16" stroke="#f3e6c4" stroke-width="3" vector-effect="non-scaling-stroke"/>`).join('')
    + '<path id="pnow" stroke="#fff" stroke-width="3" vector-effect="non-scaling-stroke"/>';
  map.fly.start(t.points, m, ({ at, i, f, km, playing }) => {
    const a = t.points[i], b = t.points[Math.min(i + 1, t.points.length - 1)];
    $('h-alt').textContent = a[2] === null ? '–' : metres(a[2] + ((b[2] ?? a[2]) - a[2]) * f);
    $('h-km').textContent = `${km.toFixed(1)} km`;
    $('h-t').textContent = hrs(m.moving[i] / 3600);
    $('h-hr').textContent = a[4] ?? '–';
    flying.playing = playing;
    $('h-when').textContent = days.findLast((d) => d.i <= i)?.line ?? when(t.date);
    flownTo(at, playing);
    const k = visits.findIndex((v) => i >= v.from && i <= v.to);
    if (k >= 0 && k !== flying.last && playing) toast(visits[k].hut.name, metres(visits[k].hut.alt));
    if (k >= 0) flying.last = k;
    const now = at * secs, n = shots.findIndex((s) => now >= s.from - 1e-6 && now < s.from + HOLD);
    showShot(shots[n]?.p ?? null, shots[n < 0 ? shots.findIndex((s) => s.from > now) : n + 1]?.p);
  }, { secs });
  $('play').focus();
}
/** Flies an early explorer's journey, waiting at each stop while its part of the story is read. */
async function flyJourney(j) {
  if (needs3d()) return;
  await goThere(j);
  if (ui.open?.journey !== j || flying) return;
  setTopo(false);
  let land;
  try { land = await loadHeights(j.region); } catch { return toast('No map here yet', 'The 3D map of this area is not on this device. Try again when you are online.'); }
  if (ui.open?.journey !== j || flying || land.w < 2) return;
  const region = regionById(j.region), points = j.points.map(([lat, lon]) => [lat, lon, heightIn(land, region, lat, lon)]), total = j.along.at(-1), { secs, far } = flightOf(total);
  const pr = profile(points, j.along, 1000, 96), f = flying = { t: { points }, urls: new Map(), made: [], stop: -1, wait: 0, then: 0 };
  document.body.classList.add('fly', 'journey');
  $('h-name').textContent = j.name;
  $('h-when').textContent = `${j.who}, ${j.year}`;
  $('speed').textContent = '1×';
  $('psvg').setAttribute('viewBox', '0 0 1000 96');
  $('psvg').innerHTML = `${hills(pr.d)}${j.stops.map((s) => `<path d="M${s.km / total * 1000} 0V96" stroke="#f2622e" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>`).join('')}<path id="pnow" stroke="#fff" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
  $('tale').hidden = false;
  const to = (n) => map.fly.seek(j.stops[n].km / total);
  $('tale').onclick = (e) => { const b = e.target.closest('[data-jgo]'); if (b) to(Math.min(j.stops.length - 1, Math.max(0, f.stop + Number(b.dataset.jgo)))); };
  map.fly.start(points, { km: j.along }, ({ at, i, km, playing }) => {
    const now = performance.now(), n = stopAt(j.stops, km), rate = SPEEDS[$('speed').textContent];
    $('h-alt').textContent = metres(points[i][2] ?? 0);
    $('h-km').textContent = `${km.toFixed(1)} km`;
    flownTo(at, playing);
    if (playing) f.wait -= Math.min(0.1, (now - f.then) / 1000) * rate;
    f.then = now;
    if (n !== f.stop) {
      const held = $('tale').contains(document.activeElement) && document.activeElement.dataset.jgo;
      f.stop = n; f.wait = waitFor(j.stops[n]);
      $('tale').innerHTML = explorers.card(j, n);
      if (held) ($('tale').querySelector(`[data-jgo="${held}"]:enabled`) ?? $('tale').querySelector('[data-jgo]:enabled')).focus();
      show('setOpenEnd', j.stops[n].id);
    }
    map.fly.speed(f.wait > 0 ? 0 : rate);
  }, { secs, far });
  $('play').focus();
}
/** Flies a plan's whole way, day by day, waiting at each place a night is spent. */
async function flyPlan(p) {
  if (needs3d()) return;
  if (hereId() !== p.region && REGIONS.some((r) => r.id === p.region)) await setRegion(p.region);
  let land = null;
  try { land = await loadHeights(p.region); } catch { /* said below */ }
  if (openPlan() !== p || flying) return;
  if (!(land?.w > 1)) return toast('No map here yet', 'The 3D map of this area is not on this device. Try again when you are online.');
  const way = flightOver(planLegs(p).map((l) => ({ ...l, hours: hoursOfLeg(l) })), nearHuts(p.region));
  if (!way) return toast('Nothing to fly yet', 'Add where you start and a stop or two first.');
  setTopo(false);
  const region = regionById(p.region), points = way.points.map(([lat, lon]) => [lat, lon, heightIn(land, region, lat, lon)]), total = way.km.at(-1);
  const secs = flySecs(total), pr = profile(points, way.km, 1000, 96), x = (i) => way.km[i] / total * 1000, many = p.days.length > 1;
  const cards = way.stops.map((s) => { const h = byId(huts, s.place.id); return h && h.art !== false && { id: `hut/${h.id}`, note: `${stopWords(s)}, ${metres(h.alt)}`, alt: `A painting of ${h.name}`, art: [...(s.night ? [paintingOf(h, { night: true, snowLine: null })] : []), paintingOf(h), `${ART}huts/${h.id}.webp`] }; });
  const f = flying = { t: { points }, urls: new Map(), made: [], stop: -1, wait: 0, then: performance.now() };
  document.body.classList.add('fly', 'planflight');
  $('flyshot').disabled = true;
  $('h-name').textContent = p.name || 'Untitled plan';
  $('h-hrbox').hidden = true;
  $('h-t').nextElementSibling.textContent = 'walking';
  $('speed').textContent = '1×';
  $('psvg').setAttribute('viewBox', '0 0 1000 96');
  $('psvg').innerHTML = way.days.map((d, k) => (k % 2 ? `<path d="M${x(d.i)} 0H${x(d.end)}V96H${x(d.i)}Z" fill="#f3e6c4" opacity=".13"/>` : '')).join('') + hills(pr.d)
    + way.stops.map((s) => `<path d="M${x(s.i)} 0V96" stroke="#f2622e" ${s.night ? 'stroke-width="2"' : 'stroke-dasharray="3 3"'} vector-effect="non-scaling-stroke"/>`).join('')
    + '<path id="pnow" stroke="#fff" stroke-width="3" vector-effect="non-scaling-stroke"/>';
  map.fly.start(points, { km: way.km }, ({ at, i, f: part, km, playing }) => {
    const now = performance.now(), rate = SPEEDS[$('speed').textContent], n = lastStop(way.stops, km), s = way.stops[n], b = Math.min(i + 1, points.length - 1), mid = (list) => list[i] + (list[b] - list[i]) * part;
    const high = points[i][2];
    $('h-alt').textContent = high === null ? '–' : metres(high + ((points[b][2] ?? high) - high) * part);
    $('h-km').textContent = `${mid(way.walked).toFixed(1)} km`;
    $('h-t').textContent = hrs(mid(way.hours));
    flownTo(at, playing);
    if (playing) f.wait -= Math.min(0.1, (now - f.then) / 1000) * rate;
    f.then = now;
    const near = s && (km - s.km) / total * secs < CARD;
    if (n !== f.stop) {
      f.wait = playing && near && n > f.stop && s.night ? NIGHT : 0;
      f.stop = n;
      if (near && playing && !cards[n]) toast(stopWords(s));
    }
    const d = way.days.findLast((y) => (f.wait > 0 ? y.i < s.i : y.i <= i)) ?? way.days[0]; // the day isn't over until the flight moves on
    const say = [many && `Day ${d.day + 1} of ${p.days.length}${p.start ? `, ${when(addDays(p.start, d.day))}` : ''}`, way.gap[b] ? 'No track on the map here, so this is a straight line' : `${d.from || 'Start'} to ${d.to}`].filter(Boolean).join('. ');
    if ($('h-when').textContent !== say) $('h-when').textContent = say;
    showShot(near && cards[n] || null, cards[n + 1] || null);
    map.fly.speed(f.wait > 0 ? 0 : rate);
  }, { secs });
  $('play').focus();
}
/** The first of some pictures that can be had here, as a night painting may not be on this device, or ''. */
async function firstPicture(list) {
  for (const url of list) { const img = new Image(); img.src = url; try { await img.decode(); return url; } catch { /* the next one */ } }
  return '';
}
/** Puts up the photo the flight has come to, or takes the last one down, and fetches the next. */
async function showShot(p, next) {
  const f = flying, get = (x) => { if (!f.urls.has(x)) f.urls.set(x, x.art ? firstPicture(x.art) : fullPicture(x.id).then((b) => { if (!b) return thumbUrl(x.id); const url = URL.createObjectURL(b); if (flying === f) f.made.push(url); else URL.revokeObjectURL(url); return url; })); return f.urls.get(x); };
  if (!f) return; // the last frame of a flight that has been left
  if (next) get(next);
  if (f.shot === p) return;
  f.shot = p;
  const box = $('flyshot');
  if (!p) { box.classList.remove('up'); return; }
  const url = await get(p), img = box.querySelector('img');
  if (url) img.src = url;
  await img.decode().catch(() => {});
  if (flying !== f || f.shot !== p) return;
  if (!url) return box.classList.remove('up'); // not on this device, and no reception
  img.alt = p.alt || p.note || 'Photo from the tramp';
  box.querySelector('span').textContent = p.note;
  box.hidden = false;
  requestAnimationFrame(() => box.classList.toggle('up', flying === f && f.shot === p));
}
$('flyshot').onclick = () => {
  if (!flying?.shot) return;
  if (flying.playing) map.fly.toggle();
  const { t, shot } = flying;
  album.look(album.onTramp(t).map((p) => p.id), shot.id);
};
function endFly() {
  if (!flying) return;
  const { t, made } = flying;
  flying = null;
  $('flyshot').hidden = true; $('flyshot').classList.remove('up'); $('flyshot').querySelector('img').removeAttribute('src');
  made.forEach((url) => URL.revokeObjectURL(url));
  $('flyshot').disabled = false;
  document.body.classList.remove('fly', 'journey', 'planflight');
  $('tale').hidden = true; $('tale').innerHTML = '';
  map.fly.stop();
  map.resize();
  drawLines();
  map.frame(t.points);
}

// ---- Events --------------------------------------------------------------
/** Makes an area or a map sheet the one the panel is about. */
function settle(id) {
  const at = isGap(id) ? gps.follow && gps.here || middleOf(regionById(id)) : null;
  ui.gap = at ? id : null; ui.region = at ? nearestArea(at.lat, at.lon) : id; ui.moved = null;
}
/** Goes to the area or map sheet a tramp is on, if the panel is not about it already. */
/** Whether the planned tramps on the map can be opened from the page that is open. */
const plansOpen = () => look.planned && !ownLines() && !(ui.open?.groutes || ui.open?.groute || ui.open?.takeout || ui.open?.pin); // the last ones may be half filled in
/** Opens the planned tramp whose line was tapped, or a list to choose from. False if there was none. */
function pickPlanned({ gap }) {
  if (!plansOpen()) return false;
  const list = plansAt(plannedHere(), gap);
  if (!list.length) return false;
  show('tell');
  if (list.length > 1) go({ planned: list.map((p) => p.id) }, 'plan'); else if (list[0].offer) give.press({ givelook: list[0].offer }); else openAPlan(list[0]);
  return true;
}
function plannedView(ids) {
  const list = plansToCome().map((x) => x.p).filter((p) => ids.includes(p.id));
  return `<button class="back" data-back>All plans</button><h2>Planned along here</h2><p>${list.length === 1 ? 'One planned tramp goes' : `${list.length} planned tramps go`} this way. Choose one to open it.</p>${list.map(planCard).join('')}`;
}
/** The recorded tramps a tap would open, the latest first, or null where the page that is open leaves them alone. */
function trampsUnder(tap) {
  const open = ui.open, shown = open?.tramp;
  if (!look.recorded && !shown && !open?.joining) return null; // no tramp is on the map, so the tap is for the track
  const coloured = look.tracks && look.walked;
  const found = () => trampsAt(state.tramps, tap, coloured ? painting.flatMap((r) => r.done ?? []) : []);
  if (placer.isPlacing() || openPlan() || open?.story || open?.finish || open?.walk || open?.path || open?.journey || open?.footprint || open?.track || open?.araroa || open?.stage) return null; // their own lines are on the map
  if (open?.joining) {
    const near = found();
    return joinable(open.joining.t, state.tramps).filter((y) => near.includes(y));
  }
  if (open?.groutes || open?.groute || open?.takeout || open?.pin) return null; // these may be half filled in
  if (shown && (flat() || !coloured)) return null; // the other tramps are not on the map
  const list = found();
  return list.length === 1 && list[0] === shown ? [] : list;
}
/** Opens the tramp whose line was tapped on either map, or a list to choose from where several went the same way. False if there was none to open. */
function pickTramp(tap) {
  if (!placer.isPlacing() && (picker.track(tap) || pickPlanned(tap))) return true;
  const list = trampsUnder(tap);
  if (list && ui.open?.joining) {
    if (list.length) pickJoin(list[0]);
    return true; // a tap that misses must not leave this page
  }
  if (!list?.length) return false;
  show('tell');
  if (list.length === 1) openTramp(list[0]); else go({ here: list }, 'tramps');
  return true;
}
/** Whether a click there would open or tell something about a line, for the mouse pointer. The topo map knows its own tracks and guided routes. */
const lineUnder = (tap) => !placer.isPlacing() && !!(picker.over(tap) || (plansOpen() && plansAt(plansDrawn, tap.gap).length) || trampsUnder(tap)?.length || (!flat() && !picker.isOn() && trackLabel(tap)));
async function openTramp(t) {
  const from = ui.open?.here?.includes(t) ? ui.open : null;
  await goThere(t);
  go({ tramp: t, from }, 'tramps');
  show('frame', t.points);
}
function hereView(list) {
  const left = list.filter((t) => state.tramps.includes(t));
  return `<button class="back" data-back>All tramps</button><h2>Tramps along here</h2><p>${left.length === 1 ? 'One of your tramps' : `${left.length} of your tramps`} came this way. Choose one to see it on the map.</p>${left.map((t) => trampCard(t)).join('')}`;
}
const goThere = async (t) => { if (t.region !== (ui.gap ?? ui.region) && SHEETS.some((r) => r.id === t.region)) await setRegion(t.region); };
async function setRegion(id) {
  gps.loose();
  settle(id);
  try { localStorage.setItem('region', ui.region); } catch { /* storage blocked */ }
  draw();
  seeLand([id]); seeSignal([id]); seeIce([id]);
  topo?.setRegion(id);
  if (!map || (low.on && flat())) return drawLines();
  $('load').textContent = `Loading ${areaName(id)}…`;
  try {
    if (await map.setRegion(id)) { skybar.moved(); $('load').textContent = ''; drawLines(); show('paintHuts', isBagged, ui.open?.hut?.id ?? null); }
  } catch (e) { console.warn('Map', e); if (id === hereId()) $('load').textContent = !navigator.onLine && !isKept(id) ? `${areaName(id)} is not saved on this device. Tap its name at the top and save it while you have reception.` : 'The map did not load. Your huts and plans still work.'; }
}
/** The panel goes on into the area that the map has reached. */
function moveIn(id) {
  settle(id); ui.find = '';
  seeLand([ui.region]); seeSignal([id]); seeIce([id]);
  try { localStorage.setItem('region', ui.region); } catch { /* storage blocked */ }
}
/** The 3D map has been scrolled into another area, or sent to this device's position there. A page that is open stays, and the rest of the panel follows when it closes. */
async function wander(id) {
  const slow = setTimeout(() => { $('load').textContent = `Loading ${areaName(id)}…`; }, 1200);
  let done = false;
  try { done = await map.setRegion(id, true); } finally { clearTimeout(slow); if ($('load').textContent.startsWith('Loading')) $('load').textContent = ''; }
  if (!done) return false;
  arrive(id);
  return true;
}
/** Tells the page that the map is in another area now. */
function arrive(id) {
  if (!ui.open || ui.open.hut || ui.open.end || ui.open.camp || ui.open.name || ui.open.walk || ui.open.walks || ui.open.path || ui.open.journey || ui.open.araroa || ui.open.stage) moveIn(id); else ui.moved = id === (ui.gap ?? ui.region) ? null : id;
  need(id).catch(() => {});
  skybar.moved();
  if (!ui.open || !$('body').contains(document.activeElement)) { const at = ui.open ? $('body').scrollTop : 0; draw(); $('body').scrollTop = at; } else need(id).catch(() => {});
  drawLines(); show('paintHuts', isBagged, ui.open?.hut?.id ?? null);
}
const byId = (list, id) => list.find((x) => x.id === id);

$('panel').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset, plan = ui.open?.plan;
  if (share.press(d) || give.press(d) || pressShared(d)) return;
  if (thenNow.press(b, ui.open?.hut) || album.press(b) || pins.press(b) || ownEnds.press(b) || birds.press(b) || plants.press(b) || names.press(b) || falls.press(b) || dips.press(b) || bridges.press(b) || caves.press(b) || coast.press(b) || relics.press(b) || trees.press(b) || lost.press(b) || korero.press(b) || wrecks.press(b) || strange.press(b) || mystery.press(b) || trout.press(b) || rocks.press(b) || iceAge.press(b) || tides.press(b)) return;
  if (footprints.press(b)) return;
  if ('footshow' in d) { if (innerWidth <= 760) snap(stops()[0]); show('frame', footPoints(ui.open.footprint)); return; }
  if (d.walk) return openWalk(d);
  if (walks.press(d)) return;
  if (back.press(d, album.look)) return;
  if (d.grplan) return planRoute(guided.find(d.grplan));
  const routed = guided.press(d, openRoute);
  if (routed) { if (typeof routed === 'string') { redrawHere(); if (routed === 'turn') $('body').scrollTop = 0; } return; }
  if (d.today) { const p = byId(state.plans, d.today); if (!p) return; if (p.region !== ui.region && REGIONS.some((r) => r.id === p.region)) await setRegion(p.region); return openToday(p); }
  if (d.reached) return today.reached(ui.open.today, +d.reached);
  if ('locate' in d) return today.find(ui.open.today);
  if (d.badge) return go({ badge: d.badge });
  if ('badges' in d) return go({ badges: true });
  if ('walked' in d) return openWalked();
  if (araroa.press(d) || explorers.press(b)) return;
  if (d.track) {
    ui.open.track = d.track;
    redrawHere(); drawLines();
    const pts = leftOf(d.track).flatMap((l) => l.way.parts.flatMap((p) => p.points));
    return pts.length && show('frame', pts);
  }
  if (b.id.startsWith('t-')) return go(null, b.id.slice(2));
  if (d.region) { if (d.region !== ui.region) { if (ui.open?.walked) { ui.open = { walked: true, asked: ui.open.asked }; $('body').scrollTop = 0; } else if (!ui.open?.next && !ui.open?.ends && !ui.open?.alerts && !ui.open?.camps && !ui.open?.photos) ui.open = null; ui.find = ''; await setRegion(d.region); } return; }
  if (d.bag) return toggleBag(byId(huts, d.bag));
  if ('again' in d) return visitAgain(ui.open.hut);
  if (d.dropvisit) return dropVisit(ui.open.hut, +d.dropvisit);
  if (d.hut) return openHut(byId(huts, d.hut));
  if ('areas' in d) { go(ui.open?.areas ? null : { areas: true, from: ui.open?.settings ? ui.open : null }); if (innerWidth <= 760) snap(stops()[ui.open ? 2 : 1]); return; }
  if (b.id === 'nzmap') { const r = b.getBoundingClientRect(), id = e.clientX ? areaAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, huts) : null; if (!id) return; ui.open = null; ui.tab = 'huts'; ui.find = ''; $('body').scrollTop = 0; if (innerWidth <= 760) snap(stops()[1]); return setRegion(id); }
  if (d.area) { ui.open = null; ui.tab = 'huts'; ui.find = ''; $('body').scrollTop = 0; if (innerWidth <= 760) snap(stops()[1]); return setRegion(d.area); }
  if (d.keep) return keepArea([d.keep], !isKept(d.keep));
  if ('getall' in d) return getEverything();
  if ('keepall' in d) return keepArea(SHEETS.map((r) => r.id), true);
  if ('back' in d) return go((ui.open?.tramp || ui.open?.areas || ui.open?.ready || ui.open?.rock || ui.open?.signal || ui.open?.steep || ui.open?.sos || ui.open?.iceage || ui.open?.hunt) && ui.open.from ? ui.open.from : null);
  if ('unpeek' in d) return ui.open.offer ? go(null, 'plan') : go(ui.open.from ?? { next: true }, ui.open.from?.check ? ui.tab : 'plan');
  if ('keeptrip' in d) return keepTrip();
  if (d.map) { if (d.map === 'sun' || d.map === 'treasure') skybar.toggle(false); setLook('map', d.map); sunButton(); await map?.setStyle(look.map, look.names); draw(); return drawLines(); }
  if ('land' in d) return go({ land: true }, 'plan');
  if ('hunt' in d) return go({ hunt: true }, 'plan');
  if (d.tidestart) { const p = openPlan(); p.start = d.tidestart; keep(); return redrawHere(); }
  if (d.sos) return openSos(d.sos);
  if (sos.press(d)) return;
  if (d.picture) return openPicture(b.querySelector('img'));
  if ('askclaude' in d) return copyAsk(ui.open.hut);
  if ('research' in d) return go({ research: true }, 'plan');
  if ('signal' in d) return go({ signal: true, ...(ui.open?.hut && { from: ui.open }) }, ui.open?.hut ? ui.tab : 'plan');
  if ('signalway' in d) return showSignal(plan);
  if ('steepway' in d) return showSteep(plan);
  if (d.climb) return showSteep(plan, d.climb);
  if ('steep' in d) return go({ steep: true, ...(ui.open && { from: ui.open }) }, ui.tab);
  if ('offland' in d) return showOff(plan);
  if (d.settings) { go({ settings: d.settings }); if (d.settings === 'links') { share.refresh(true); give.refresh(true); } return; }
  if ('lookreset' in d) return startLookAgain();
  if (d.low) { if (d.low === 'on') await turnLow(!low.on); else { setLow({ dark: !low.dark }); dress(); draw(); } return $('body').querySelector(`[data-low="${d.low}"]`)?.focus({ preventScroll: true }); }
  if (d.switch) { await flip(d.switch); draw(); return $('body').querySelector(`[data-switch="${d.switch}"]`)?.focus({ preventScroll: true }); }
  if (d.condition) { const v = state.visits[ui.open.hut.id]; if (v.condition === d.condition) delete v.condition; else v.condition = d.condition; keep(); draw(); return $('body').querySelector(`[data-condition="${d.condition}"]`).focus(); }
  if ('grid' in d) { ui.grid = !ui.grid; return draw(); }
  if ('poster' in d) return savePoster();
  if ('print' in d) return go({ print: true });
  if ('year' in d) return go({ year: d.year });
  if (d.card) { b.disabled = true; await shareCard(d.card, ui.open.year); b.disabled = false; return; }
  if ('saveprint' in d) { b.disabled = true; await savePrint(); b.disabled = false; return; }
  if (d.filter) { ui.filter = d.filter; return draw(); }
  if (d.tab) return go(null, d.tab);
  if (d.wxhere) { forecast.choose(ui.open.hut.region, d.wxhere); return go(null, 'weather'); }
  if (d.wxday) { forecast.toggle(d.wxday); const at = $('body').scrollTop; draw(); $('body').scrollTop = at; return $('body').querySelector(`[data-wxday="${d.wxday}"]`)?.focus({ preventScroll: true }); }
  if ('wxnew' in d) return forecast.load(ui.region, true);
  if (d.plan) return openAPlan(byId(state.plans, d.plan));
  if ('newplan' in d) return createPlan();
  if ('unpick' in d) { ui.planPick = null; redrawHere(); return $('body').querySelector('[data-planpick]')?.focus({ preventScroll: true }); }
  if ('allplans' in d) { ui.allPlans = true; return redrawHere(); }
  if (d.jump) { $(d.jump)?.scrollIntoView({ block: 'start' }); return; }
  if ('next' in d) return go({ next: true }, 'plan');
  if ('ends' in d) return go({ ends: true }, 'plan');
  if ('camps' in d) return go({ camps: true }, 'plan');
  if (d.camp) return pickCamp(byId(camps, d.camp));
  if (d.plancamp) return createPlan(byId(camps, d.plancamp));
  if ('alerts' in d) { go({ alerts: true }, 'plan'); return alerts.load(); }
  if ('alertsnew' in d) return alerts.load(true);
  if (d.end) return pickEnd(byId(places, d.end));
  if (d.planfrom) return createPlan(null, byId(places, d.planfrom));
  if (d.trip) { const [k, v] = d.trip.split(','); trip[k] = +v; return redrawHere(); }
  if ('finish' in d) return go({ finish: true }, 'plan');
  if (d.finishset) { const [k, v] = d.finishset.split(','); finish.choose(k, +v); redrawHere(); return drawLines(); }
  if (d.finishtrip) return takeTrip(finish.trip(d.finishtrip));
  if ('where' in d) { go({ where: true }, 'plan'); return where.load(); }
  if (d.wherestart) { where.day(d.wherestart); return redrawHere(); }
  if ('whereall' in d) { where.choose(); return redrawHere(); }
  if (d.wherearea) return where.toggle(d.wherearea);
  if ('whereagain' in d) return where.load();
  if (d.wheretrip) { const { region, t } = where.trip(d.wheretrip), { start } = where; if (region !== ui.region) await setRegion(region); return takeTrip(t, start); }
  if (d.take) return takeTrip(trip.found[d.take]);
  if (d.planto) return createPlan(byId(huts, d.planto));
  if (d.tramp) return openTramp(byId(state.tramps, d.tramp));
  if ('solid' in d) { b.disabled = true; await saveSolid(); b.disabled = false; return; }
  if ('film' in d) return ui.open.tramp ? filmTramp(ui.open.tramp) : filmRange();
  if ('joinask' in d) return chooseJoin(ui.open.tramp);
  if ('joinback' in d) return openTramp(ui.open.joining.t);
  if ('joinall' in d) { ui.open.joining.all = true; return redrawHere(); }
  if ('joinnow' in d) { const { t, on } = ui.open.joining; return joinRun(inOrder([t, ...on].filter((x) => state.tramps.includes(x)))); }
  if (d.join) return joinRun(runsNow().find((r) => r[0].id === d.join));
  if (d.unjoin) { for (const t of runsNow().find((r) => r[0].id === d.unjoin).slice(1)) t.apart = true; keep(); return draw(); }
  if ('split' in d) return splitTramp(ui.open.tramp);
  if ('fly' in d) return startFly(ui.open.tramp);
  if ('flyplan' in d) return flyPlan(openPlan());
  if ('starttour' in d) return startTour();
  if ('ready' in d) { ready.reset(); return go({ ready: { plan: ui.open?.plan }, from: ui.open?.settings ? ui.open : null }); }
  if ('getready' in d) return ready.go();
  if ('around' in d) return around.open(ui.open.hut);
  if (d.night) { const [id, day] = d.night.split(','); return night.open(byId(huts, id), day); }
  if ('toposave' in d) { paused = false; return saveTopo(undefined, true); }
  if ('oldsave' in d) { paused = false; return saveOld(d.oldsave === 'all'); }
  if ('oldoff' in d) return dropOld();
  if ('topopause' in d) { paused = true; if (keepsAll()) stopFiles(); return packs.pauseSaving(); }
  if ('toposeen' in d) { await dropSeen(); return drawSaving(); }
  if (d.garmin) return garmin.click(d.garmin);
  if (d.towatch || d.unsend || 'watchoff' in d) return watchApp.click(d);
  if ('sync' in d) return syncNow();
  if ('signout' in d) { await notify.leave(); return signOut(); }
  if (d.notify) return notify.turn(d.notify === 'on');
  if ('signin' in d) { b.disabled = true; try { await signIn(); } catch (err) { b.disabled = false; toast('Not signed in', err.message); } return; }
  if ('backup' in d) return saveBackup();
  if ('restore' in d) return $('file').click();
  if ('deltramp' in d) {
    const t = ui.open.tramp;
    if (!confirm(`Delete this tramp? Bagged huts stay bagged.${share.find('story', t.id) ? ' The link to its story stops working.' : ''}`)) return;
    share.drop('story', t.id);
    state.tramps.splice(state.tramps.indexOf(t), 1); keep(); return go(null);
  }
  const packing = ui.open?.gear, sheet = ui.open?.sheet;
  if ('tellsend' in d) return writeEmail(ui.open.home, d.tellsend === 'app');
  if (d.telldrop) { if (tell.drop(ui.open.home, d.telldrop)) redrawHere(); return; }
  if ('toplan' in d) return go({ plan: openPlan() }, 'plan');
  if (d.pack) { const g = packing.gear[d.pack]; g.packed = !g.packed; keep(); draw(); return $('body').querySelector(`[data-pack="${d.pack}"]`).focus(); }
  if (d.dropgear) { packing.gear.splice(d.dropgear, 1); keep(); return draw(); }
  if ('unpack' in d) { packing.gear.forEach((g) => { g.packed = false; }); keep(); return draw(); }
  const load = ui.open?.load;
  if (d.load) { food.press(load, d.load); keep(); return redrawHere(); }
  if ('addload' in d) { food.add(load); keep(); return redrawHere(); }
  if ('loadgear' in d) return go({ gear: load }, 'plan');
  if ('food' in d) {
    const p = plan ?? packing, fresh = !p.gear?.length;
    if (fresh) p.gear = startGear(p, state.plans);
    if (food.open(p) || fresh) keep();
    return go({ load: p }, 'plan');
  }
  const checked = ui.open?.check;
  if ('check' in d) return check.run(checked);
  if ('swaps' in d) return check.swaps(checked, { dayHours: trip.dayHours, pace: myPace() ?? 1 });
  if (d.startday) { checked.start = d.startday; keep(); return check.run(checked); }
  if (d.swap) { const { region, t } = check.chosen(checked, d.swap); if (region !== ui.region) await setRegion(region); return takeTrip(t, checked.start); }
  if (d.gpx) return saveCourse(ui.open.watch, d.gpx);
  if ('sharesheet' in d) return shareSheet(sheet);
  if ('printsheet' in d) return printSheet(sheet);
  if (ui.open?.paper && paperMaps.press(d, ui.open.paper)) return;
  if (!plan) return;
  if (d.turntrack || d.droptrack) {
    const [i, j, k] = (d.turntrack ?? d.droptrack).split(',').map(Number), leg = plan.days[i].legs[j];
    if (d.turntrack) leg.via[k] = turned(leg.via[k]); else leg.via.splice(k, 1);
    leg.hours = leg.to ? planHours(leg, plan.region) : '';
    keep(); redrawHere(); return drawLines();
  }
  if ('pickstops' in d) return picker.start(plan);
  if ('nodate' in d) { dating = ''; plan.start = ''; keep(); return redrawHere(); }
  if ('setdate' in d) { dating = plan.id; redrawHere(); $('p-start').focus({ preventScroll: true }); try { $('p-start').showPicker(); } catch { /* the box is there to press instead */ } return; }
  if ('gear' in d) { if (!plan.gear?.length) { plan.gear = startGear(plan, state.plans); keep(); } return go({ gear: plan }, 'plan'); }
  if ('sheet' in d) return go({ sheet: plan }, 'plan');
  if ('watch' in d) watchApp.opened();
  if ('watch' in d) return go({ watch: plan }, 'plan');
  if ('papermaps' in d) return go({ paper: plan }, 'plan');
  if ('give' in d) { go({ give: plan }, 'plan'); return give.refresh(true); }
  if ('home' in d) { if (plan.start && (!plan.due || !plan.alarm)) { Object.assign(plan, usualTimes(plan)); keep(); } return go({ home: plan }, 'plan'); }
  if ('gocheck' in d) return go({ check: plan }, 'plan');
  if (d.addleg) { const legs = plan.days[d.addleg].legs; legs.push({ from: legs.at(-1)?.to ?? plan.days[d.addleg - 1]?.legs.at(-1)?.to ?? '', to: '', hours: '' }); keep(); draw(); return $('body').querySelector(`[data-leg="${d.addleg},${legs.length - 1},to"]`).focus(); }
  if ('addday' in d) { plan.days.push({ legs: [{ from: plan.days.at(-1)?.legs.at(-1)?.to ?? '', to: '', hours: '' }] }); keep(); return draw(); }
  if (d.dropleg) { const [i, j] = d.dropleg.split(',').map(Number); const gone = plan.days[i].legs.splice(j, 1)[0], next = plan.days[i].legs[j]; if (next) next.from = gone.from; if (!plan.days[i].legs.length && plan.days.length > 1) plan.days.splice(i, 1); keep(); draw(); return drawLines(); }
  if ('doneplan' in d) return finishPlan(plan);
  if ('undoneplan' in d) { delete plan.done; keep(); go({ plan }, 'plan'); return toast('Back in your plans', 'Its huts stay bagged.'); }
  if ('delplan' in d && confirm(`${plan.done ? 'Delete this tramp? Bagged huts stay bagged.' : 'Delete this plan?'}${share.find('trip', plan.id) ? ' The link for someone at home stops working too.' : ''}`)) { share.drop('trip', plan.id); state.plans.splice(state.plans.indexOf(plan), 1); keep(); go(null); }
});

$('panel').addEventListener('input', (e) => {
  const el = e.target, { hut, plan } = ui.open ?? {};
  if (el.id === 'footfind') { ui.foot = el.value; $('footlist').innerHTML = footprints.rows(); return; }
  if (el.id === 'find') { ui.find = el.value; $('hutlist').innerHTML = hutListInner(); return; }
  if (el.id === 'v-date') {
    state.visits[hut.id].date = el.value;
    if ($('v-stamp')) $('v-stamp').innerHTML = stamp(hut, { bagged: true, date: el.value });
  }
  else if (el.dataset.againdate) {
    state.visits[hut.id].again[el.dataset.againdate].date = el.value;
    $('v-count').textContent = visitCount(beenTo(hut.id).length); // the list goes back into order when the page is next opened
  }
  else if (names.input(el)) return;
  else if (el.id === 'f-find') return void falls.input(el);
  else if (el.id === 'd-find') return void dips.input(el);
  else if (el.id === 'b-find') return void bridges.input(el);
  else if (el.id === 'c-find') return void coast.input(el);
  else if (el.id === 'relic-find') return void relics.input(el);
  else if (el.id === 'tr-find') return void trees.input(el);
  else if (lost.input(el)) return;
  else if (korero.input(el)) return;
  else if (trout.input(el)) return;
  else if (thenNow.input(el)) return;
  else if (pins.input(el) || ownEnds.input(el) || birds.input(el) || falls.input(el) || dips.input(el) || bridges.input(el) || caves.input(el) || coast.input(el) || relics.input(el) || trees.input(el)) { /* kept below */ }
  else if (el.id === 'v-note') state.visits[hut.id].note = el.value;
  else if (el.id === 'v-company') { if (el.value) state.visits[hut.id].company = el.value; else delete state.visits[hut.id].company; }
  else if (el.id === 'td-names') return today.names(ui.open.today, el.value);
  else if (el.id === 'p-name') plan.name = el.value;
  else if (el.id === 'p-notes') plan.notes = el.value;
  else if (el.id === 't-name') ui.open.tramp.name = el.value;
  else if (el.id === 'st-words') taleOf(ui.open.story).words = el.value;
  else if (el.dataset.grams) {
    const p = ui.open.gear, g = p.gear[el.dataset.grams];
    if (el.value !== '' && +el.value >= 0 && +el.value <= 50000) g.g = +el.value; else delete g.g;
    $('gearload').innerHTML = food.line(p);
  }
  else if (give.input(el)) return;
  else if (tell.input(el)) { $('homelink').innerHTML = homeLink(ui.open.home); return; }
  else if (el.dataset.homefield) { const p = ui.open.home, k = el.dataset.homefield; if (el.value) p[k] = el.value; else delete p[k]; $('homepage').innerHTML = homePaper(p); $('homelink').innerHTML = homeLink(p); drawHome(p); }
  else if (el.dataset.sheetfield) { const p = ui.open.sheet, k = el.dataset.sheetfield; if (el.value) p[k] = el.value; else delete p[k]; $('paper').innerHTML = paper(p); }
  else if (el.dataset.leg) {
    const [i, j, k] = el.dataset.leg.split(','), leg = plan.days[i].legs[j];
    leg[k] = k === 'hours' ? (+el.value > 0 ? +el.value : '') : el.value;
    if (k === 'to' && plan.days[i].legs[+j + 1]) plan.days[i].legs[+j + 1].from = el.value; // stops run on from each other
    const known = !leg.via?.length && state.times[legKey(leg.from, leg.to)];
    if (k === 'hours' && leg.hours && !leg.via?.length && findPlace(leg.from, nearPlaces(plan.region)) && findPlace(leg.to, nearPlaces(plan.region))) state.times[legKey(leg.from, leg.to)] = leg.hours;
    else if (k !== 'hours' && !leg.hours && known) { leg.hours = known; $('body').querySelector(`[data-leg="${i},${j},hours"]`).value = known; }
    if (k !== 'hours') {
      const way = wayOf(leg, plan.region);
      if (way && !leg.hours) { leg.hours = roundHours(way.hours * (myPace() ?? 1)); $('body').querySelector(`[data-leg="${i},${j},hours"]`).value = leg.hours; }
      for (const n of [+j, +j + 1]) { const at = $('body').querySelector(`[data-way="${i},${n}"]`); if (at) at.innerHTML = wayNote(plan.days[i].legs[n], plan.region); }
    }
    const t = planTotals(plan);
    $('body').querySelector(`[data-daytotal="${i}"]`).textContent = t.days[i] ? hrs(t.days[i]) : '';
    $('body').querySelectorAll('[data-dayway]').forEach((el) => { el.textContent = dayFacts(plan, +el.dataset.dayway); });
    $('body').querySelectorAll('[data-daydusk]').forEach((el) => { el.textContent = dusk(plan, +el.dataset.daydusk, t.days[+el.dataset.daydusk]); });
    $('p-sum').innerHTML = planSummary(plan);
    drawAlong(plan);
  } else return;
  keep();
});
/** Reads the files just chosen with one of the panel's file buttons. */
function takeChosen(el) {
  const f = [...el.files];
  el.value = '';
  if (f.length) (el.id === 'groutefile' ? addRoutes : addFiles)(f);
}
// The panel may be drawn again while the phone's file picker is open, by syncing or a map arriving. The button that opened it is
// then off the page, where the panel can't hear it, so it is listened to itself.
let choosing = null; // kept so that the browser does not throw it away meanwhile
$('panel').addEventListener('click', ({ target: el }) => {
  if (el.type !== 'file') return;
  choosing = el;
  el.onchange = () => { if (!el.isConnected) takeChosen(el); };
});
$('panel').addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.joinpick) { const id = el.dataset.joinpick; pickJoin(byId(state.tramps, id)); $('body').querySelector(`[data-joinpick="${id}"]`)?.focus({ preventScroll: true }); return; }
  if (el.dataset.garminPick) garmin.pick(el.dataset.garminPick, el.checked);
  if (el.dataset.grfield) { guided.edit(ui.open.groute, el.dataset.grfield, el.value); const at = $('body').scrollTop; draw(); $('body').scrollTop = ui.msg ? 0 : at; return; }
  if (ownEnds.rename(el)) return;
  if (el.type === 'file') return takeChosen(el);
  if (el.dataset.planpick) { const key = el.dataset.planpick; ui.planPick = { ...planPick().pick, region: ui.region, [key]: el.value }; redrawHere(); return $('body').querySelector(`[data-planpick="${key}"]`)?.focus({ preventScroll: true }); }
  if (el.id === 'wxplace') { forecast.choose(ui.region, el.value); draw(); return forecast.load(ui.region); }
  if (tides.change(el)) return;
  if (give.tick(el)) return;
  if (el.dataset.tellpick) { tell.pick(ui.open.home, el.dataset.tellpick, el.checked); $('homelink').innerHTML = homeLink(ui.open.home); return; }
  if (el.id === 'o-start') {
    const p = ui.open.home;
    if (el.value && el.value < '2000') return; // the year is still being typed
    moveStart(p, el.value); keep(); // the box being typed in is left as it is
    $('o-due').value = p.due ?? ''; $('o-alarm').value = p.alarm ?? '';
    $('homepage').innerHTML = homePaper(p); $('homelink').innerHTML = homeLink(p); return drawHome(p);
  }
  if (el.id === 'p-start') { const p = ui.open.plan; dating = p.id; if (p.due || p.alarm) moveStart(p, el.value); else p.start = el.value; keep(); redrawHere(); }
  if (el.dataset.leg) {
    if (el.type !== 'number') el.parentElement.querySelector('.dot').innerHTML = stopDot(el.value, ui.open.plan.region);
    drawLines();
  }
  if (el.dataset.guide) {
    const l = facts(ui.open.tramp).legs[el.dataset.guide], k = legKey(l.from, l.to);
    if (+el.value > 0) state.times[k] = +el.value; else delete state.times[k];
    keep(); draw();
  }
});
$('panel').addEventListener('keydown', (e) => {
  if (e.target.id !== 'find' || e.key !== 'Enter' || e.isComposing || !ui.find.trim()) return;
  const first = $('hutlist').querySelector('[data-hut]');
  if (first) { e.preventDefault(); e.target.blur(); first.click(); }
});
$('panel').addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'giveform') { document.activeElement?.blur(); return give.send(ui.open.give); }
  if (e.target.id === 'tellform') { if (tell.add(ui.open.home)) redrawHere(); return; }
  if (e.target.id === 'garminkey') return garmin.link($('gkey').value);
  if (e.target.id === 'watchcode') return watchApp.link($('wcode').value);
  const name = $('gearname')?.value.trim();
  if (!name) return;
  ui.open.gear.gear.push({ name, packed: false });
  keep(); draw(); $('gearname').focus();
});
addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); $('drop')?.classList.add('over'); } });
addEventListener('dragleave', () => $('drop')?.classList.remove('over'));
addEventListener('drop', (e) => {
  if (!e.dataTransfer?.files.length) return;
  e.preventDefault();
  const files = [...e.dataTransfer.files], shots = files.filter((f) => f.type.startsWith('image/')), rest = files.filter((f) => !shots.includes(f));
  if (shots.length) album.add(shots, { hut: ui.open?.hut ?? ui.open?.fall ?? ui.open?.dip ?? ui.open?.bridge ?? ui.open?.cave ?? ui.open?.coast ?? ui.open?.relic ?? ui.open?.tree ?? null, fall: ui.open?.fall ?? null, dip: ui.open?.dip ?? null, bridge: ui.open?.bridge ?? null, cave: ui.open?.cave ?? null, coast: ui.open?.coast ?? null, relic: ui.open?.relic ?? null, tree: ui.open?.tree ?? null });
  if (rest.length) addFiles(rest);
});

$('play').onclick = () => map.fly.toggle();
$('close').onclick = endFly;
$('stats').onclick = () => setLook('stats', !look.stats);
// ---- Sun and weather -------------------------------------------------------
const skybar = createSkyBar({
  box: $('skybar'), look, trouble: toast,
  centre() {
    const list = inRegion(), mean = (k) => list.reduce((n, h) => n + h[k], 0) / list.length;
    return { id: ui.region, lat: +mean('lat').toFixed(2), lon: +mean('lon').toFixed(2), top: Math.max(...list.map((h) => h.alt)) };
  },
  show: (sky) => { mapSky = sky; followLight(); return map?.setSky(sky); },
});
// The hut paintings follow the light set on the map, or else the real sun.
let mapSky = null;
function followLight() {
  const h = inRegion()[0];
  setMood(!look.moods ? { night: false, snowLine: null } : moodOf(mapSky ?? sunAt(new Date(), h.lat, h.lon)));
}
mendPaintings(); followLight();
setInterval(followLight, 60000);
function sunButton() {
  $('sun').hidden = !map || look.map === 'sun' || look.map === 'treasure' || (!look.light && !look.weather);
  $('sun').setAttribute('aria-expanded', skybar.open);
}
$('sun').onclick = () => { skybar.toggle(); if (skybar.open && innerWidth <= 760) snap(stops()[0]); sunButton(); };
$('skybar').addEventListener('click', (e) => { if (e.target.closest('[data-shutsky]')) sunButton(); });
const menu = createMenus({
  layers: $('layermenu'), more: $('moremenu'), tools: $('tools'), openers: { layers: $('layers'), more: $('more') },
  async flip(k) { await flip(k); if (!$('body').contains(document.activeElement)) redrawHere(); },
});
$('layermenu').querySelector('[data-explain]').onclick = () => go({ settings: 'map' });
$('settings').onclick = () => go({ settings: 'first' });
$('sos').onclick = () => openSos();
$('photos').onclick = () => go({ photos: true });
$('speed').onclick = () => { const s = { '1×': 2, '2×': 4, '4×': 1 }[$('speed').textContent]; $('speed').textContent = `${s}×`; map.fly.speed(s); };
$('scrub').oninput = (e) => map.fly.seek(e.target.value / 1000);
addEventListener('keydown', (e) => { if (e.key === 'Escape') endFly(); });

$('zin').onclick = () => (flat() ? topo.zoom(1) : map?.zoom(0.6));
$('zout').onclick = () => (flat() ? topo.zoom(-1) : map?.zoom(1.65));
$('rot').onclick = () => (flat() ? topo.rotate() : map?.rotate());
$('north').onclick = () => topo.north();
$('home').onclick = () => { gps.loose(); if (!flat()) return map?.home(); topo.north(true); topo.setRegion(hereId()); };

// On phones the panel drags between the header alone, half the screen and nearly all of it.
const grip = $('grip'), panel = $('panel');
const stops = () => [grip.offsetHeight + panel.querySelector('header').offsetHeight, innerHeight * 0.56, innerHeight * 0.92];
// The map buttons read the height too, so that none of them ends up under the panel.
const setHeight = (h) => { for (const e of [panel, document.documentElement]) if (h) e.style.setProperty('--ph', h); else e.style.removeProperty('--ph'); document.body.classList.toggle('tall', innerHeight - parseFloat(h) < 112); }; // tall: the map buttons are in one row, right across
function snap(h) {
  setHeight(`${h}px`);
  setTimeout(() => { show('resize'); gps.wake(); }, calm.matches ? 0 : 320);
}
const calm = matchMedia('(prefers-reduced-motion:reduce)');

// ---- Screen saver --------------------------------------------------------
const saver = createSaver({
  box: $('saver'), look, huts, visits: () => state.visits, stamp, art: artwork, map: () => map,
  ended: async () => { // put the map back as it was
    document.body.classList.remove('saving');
    if (wasFlat) setTopo(true).catch(() => {});
    if (!map) return;
    map.resize();
    await setRegion(ui.gap ?? ui.region);
    await map.setStyle(look.map, look.names);
    if (!skybar.open) await map.setSky(null);
    if (ui.open?.hut) map.focus(ui.open.hut.lat, ui.open.hut.lon); else if (ui.open?.tramp) map.frame(ui.open.tramp.points);
  },
});
let wasFlat = false; // the topo map was open, so go back to it afterwards
async function playSaver(byHand = false) {
  menu.close();
  if (low.on || saver.on || flying || around.on || night.on || film.on || (ui.open?.sos && !byHand)) return;
  wasFlat = document.body.classList.contains('topo');
  if (wasFlat) await setTopo(false);
  document.body.classList.add('saving');
  map?.resize();
  saver.start(byHand);
}
// ---- Video ----------------------------------------------------------------
const film = createFilm({
  box: $('film'), map: () => map, download, trouble: toast, music: () => look.music,
  begin() { setTopo(false); document.body.classList.add('filming'); },
  ended(relit) { // put the map back as it was
    document.body.classList.remove('filming');
    if (relit) map.setSky(null);
    map.resize(); drawLines();
    if (ui.open?.tramp) map.frame(ui.open.tramp.points); else map.home();
  },
});
const fileName = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tramp';
const onFilm = (h) => ({ id: h.id, name: h.name, art: h.art === false ? '' : paintingOf(h) });
/** Asks which of a tramp's photos go in its video, and remembers the answer. */
async function filmPhotos(box, t, km) {
  const extra = new Set(t.film); // photos from another time that were put in by hand
  const list = () => {
    const day = along(t.points, km, album.onTramp(t)), got = new Set(day.map((x) => x.p.id));
    return [...day, ...beside(t.points, km, state.photos.filter((p) => extra.has(p.id) && !got.has(p.id)))].sort((a, b) => a.at - b.at);
  };
  const answer = await choosePhotos(box, {
    list, on: startWith(list(), { film: t.film, cover: t.story?.cover, inStory: (p) => inStory(t, p) }), thumb: album.setThumb,
    async add(files) { const got = await album.add(files, { stay: true }); for (const p of got) extra.add(p.id); return got; },
    secs: (n) => clipSecs(km.at(-1), n, daysIn(t).length), label: (p, i) => esc(p.note || `Photo ${i + 1}`), next: look.music ? 'Choose music' : 'Make the video',
  });
  if (!answer) return null;
  if (answer.changed) { t.film = answer.ids; keep(); }
  return list().filter((x) => answer.ids.includes(x.p.id))
    .map(({ p, at }) => ({ at, note: p.note, load: async () => (await fullPicture(p.id)) ?? (await fetch(await thumbUrl(p.id)).then((r) => r.blob())) }));
}
function filmTramp(t) {
  if (needs3d()) return;
  const { m, visits } = facts(t), every = Math.max(1, Math.floor(t.points.length / 240)), end = m.km.at(-1) || 1;
  const pts = t.points.map((p, i) => [m.km[i] / end, p[2]]).filter((p, i) => p[1] !== null && i % every === 0), lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(lo + 100, ...pts.map((p) => p[1]));
  film.make({
    name: t.name, line: spanOf(t), file: fileName(t.name), huts: visits.map((v) => onFilm(v.hut)),
    figures: [[`${end.toFixed(1)} km`, 'walked'], [metres(m.climb.at(-1)), 'climbed'], ...(visits.length ? [[`${new Set(visits.map((v) => v.hut.id)).size}`, new Set(visits.map((v) => v.hut.id)).size === 1 ? 'hut' : 'huts']] : [])],
    ask: look.flyshots ? (box) => filmPhotos(box, t, m.km) : null,
    tramp: { points: t.points, m, visits, profile: pts.map(([f, a]) => [f, (a - lo) / (hi - lo)]), days: dayLines(t) },
  });
}
function filmRange() {
  if (needs3d()) return;
  const region = REGIONS.find((r) => r.id === ui.region), list = inRegion(), got = list.filter((h) => isBagged(h.id)), mean = (k) => list.reduce((n, h) => n + h[k], 0) / list.length;
  film.make({
    name: region.long, line: `${got.length} of ${list.length} huts bagged`, file: `${region.id}-huts`, huts: (got.length ? got : list).slice(0, 4).map(onFilm),
    figures: [[`${got.length}`, 'bagged'], [`${list.length - got.length}`, 'to go'], [metres(Math.max(...list.map((h) => h.alt))), 'highest hut']],
    range: { lat: mean('lat'), lon: mean('lon') },
  });
}

// ---- What am I looking at? -------------------------------------------------
const around = createAround({ box: $('around'), huts, isBagged, onHut: (h) => pickHut(h), names: { learn: (id) => names.learn(id), of: (peak) => (look.origins ? names.ofPeak(peak) : undefined), open: pickName } });
const night = createNightSky({ box: $('night'), look, huts, isBagged, visits: () => state.visits, findPlace, addDays, download, trouble: toast, onHut: (h) => pickHut(h) });
$('around-me').onclick = () => around.open();

$('play-saver').onclick = () => playSaver(true);
let touched = Date.now();
for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll']) addEventListener(e, () => { touched = Date.now(); }, { passive: true, capture: true });
setInterval(() => {
  const busy = low.on || document.hidden || !document.hasFocus() || calm.matches || document.body.matches('.topo,.placing') || document.querySelector('dialog[open]') || document.activeElement?.matches('input,textarea,select');
  if (busy) touched = Date.now(); else if (look.saver && Date.now() - touched > 180000) playSaver();
}, 5000);

// ---- Low battery mode ------------------------------------------------------
/** Says why nothing plays, where the 3D map is what it plays on. */
function needs3d() {
  if (low.on) toast('Low battery mode is on', 'Turn it off to use the 3D map, flybys and videos.');
  return low.on || !map;
}
let was = null; // what to go back to: { flat, topo, files, tall }
async function turnLow(on) {
  $('offer').hidden = true;
  if (on === low.on) return;
  if (on) {
    for (const [up, away] of [COVERS.fly, COVERS.saver, COVERS.film]) if (up()) away();
    was = { flat: flat(), topo: !!packs?.saving() && !packs.waiting(), files: savingFiles(), tall: panel.style.getPropertyValue('--ph') };
    skybar.toggle(false); sunButton();
  }
  setLow({ on });
  dress();
  show('glowAgain');
  holdSync(on);
  gps.save(on);
  if (on) { packs?.pauseSaving(); stopFiles(); }
  if (ui.open?.settings) draw();
  drawLowBar();
  drawSaving();
  if (on) { if (packs && !flat()) await setTopo(true); toast('Low battery mode is on', packs?.wants(keptMaps()) ? 'Some of your maps are not saved yet, and saving them waits until you turn it off.' : 'Flat map only. Downloads and syncing wait.'); return; }
  const back = was ?? { flat: false };
  was = null;
  toast('Low battery mode is off', 'Everything is back as it was.');
  // What was being saved carries on, even on mobile data if it was asked for there.
  if (back.topo && !paused) saveTopo(undefined, true); else if (back.files) savePictures(); else autoTopo();
  ready.quietly().catch(() => {});
  await bring3d(back.flat);
  if (!low.on && back.tall !== undefined && innerWidth <= 760) { setHeight(back.tall); show('resize'); }
}
/** Opens the 3D map again where the topo map is, or leaves it ready under the topo map. */
async function bring3d(under) {
  const c = topo?.inSight(), stay = (go) => !low.on && go;
  if (!map3d) { if (!under) await setTopo(false); await start3d(); } else if (map) {
    const id = hereId();
    if (await map.setRegion(id).catch(() => false)) { skybar.moved(); drawLines(); show('paintHuts', isBagged, ui.open?.hut?.id ?? null); }
    if (stay(!under)) await setTopo(false);
  }
  sunButton();
  if (stay(!under) && c && c.wide < 60000) map?.focus(c.lat, c.lon);
}
const LOOKED = (at) => { const m = Math.floor((Date.now() - at) / 60000); return m < 1 ? 'You, just now' : `You, ${m} min ago`; };
let retell = 0;
/** The strip over the map that says the mode is on, and how old the position is. */
function drawLowBar() {
  const { looking } = gps;
  clearTimeout(retell);
  $('low').setAttribute('aria-pressed', low.on);
  $('lowbar').hidden = !low.on;
  const [b, say] = [$('lowbar').querySelector('[data-lownow]'), $('lowbar').querySelector('[data-lownow] b')];
  b.hidden = !low.on || !gps.on;
  if (b.hidden) return;
  const text = looking ? 'Finding you…' : gps.here ? LOOKED(gps.here.at) : 'No position yet';
  if (say.textContent !== text) say.textContent = text;
  b.querySelector('span').hidden = looking;
  if (!document.hidden) retell = setTimeout(drawLowBar, 20000);
}
$('low').onclick = () => turnLow(!low.on);
$('lowbar').onclick = (e) => { const b = e.target.closest('button'); if (b && 'lowoff' in b.dataset) turnLow(false); else if (b) gps.now(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) gps.hide(); else { gps.wake(); drawLowBar(); } });
/** Asks, and never turns it on by itself. Not over a page that covers the map: it asks at the next change instead. */
function offerLow(level) {
  if (document.hidden || Object.values(COVERS).some(([up]) => up())) return false;
  $('offer-t').textContent = `Battery at ${Math.round(level * 100)}%`;
  $('offer').hidden = false;
  return true;
}
$('offer').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if ('offeryes' in b.dataset) turnLow(true); else { $('offer').hidden = true; toast('Not turned on', 'Low battery, under More beside the map, turns it on any time.'); } };
gps.save(low.on); holdSync(low.on);

// ---- The Back button --------------------------------------------------------
// What covers the page: how to tell that it is up, and how to put it away.
const COVERS = {
  viewer: [() => $('viewer').open, () => $('viewer').close()], reader: [() => reader.open, () => reader.close()],
  around: [() => !$('around').hidden, () => $('around').querySelector('.shut').click()], night: [() => !$('night').hidden, () => $('night').querySelector('.shut').click()],
  same: [() => !$('same').hidden, () => thenNow.shut()], film: [() => !$('film').hidden, () => $('film').querySelector('[data-cancel],[data-done]').click()], fly: [() => !!flying, () => endFly()],
  saver: [() => document.body.classList.contains('saving'), () => saver.stop()], menu: [() => menu.isOpen(), () => menu.close()], placing: [() => placer.isPlacing(), () => placer.choose(null)], picking: [() => picker.isOn(), () => picker.stop()],
  tour: [() => tour.isOn(), () => tour.shut()], gift: [() => $('gift').open, () => $('gift').close()],
};
let wasTopo = false;
const trail = createTrail({
  now() {
    const over = Object.keys(COVERS).find((k) => COVERS[k][0]()) ?? '';
    if (!over || ['viewer', 'reader', 'menu'].includes(over)) wasTopo = document.body.classList.contains('topo'); // the others put the topo map up or away for a while
    return { open: ui.open, tab: ui.tab, region: ui.region, topo: wasTopo, over };
  },
  show(view) {
    for (const [up, away] of Object.values(COVERS)) if (up()) away();
    if (flat() !== view.topo && !(low.on && flat())) setTopo(view.topo);
    if (ui.open === view.open && ui.tab === view.tab) return;
    birds.hush();
    ui.open = view.open; ui.tab = view.tab; ui.msg = ''; forecastFor = null;
    const plan = ui.open?.peek ? null : openPlan(), tramp = ui.open?.tramp ?? ui.open?.story ?? ui.open?.joining?.t, pin = ui.open?.pin;
    if ((plan && !state.plans.includes(plan)) || (tramp && !state.tramps.includes(tramp)) || (pin && !state.pins.includes(pin)) || (ui.open?.end?.own && !places.includes(ui.open.end)) || (ui.open?.camp?.own && !camps.includes(ui.open.camp))) ui.open = null; // deleted since
    const area = (ui.open?.hut ?? ui.open?.tramp ?? ui.open?.camp ?? ui.open?.walk ?? ui.open?.path ?? ui.open?.journey ?? openPlan())?.region;
    if (area && area !== (isGap(area) ? ui.gap : ui.region) && SHEETS.some((r) => r.id === area)) setRegion(area); else draw();
    $('body').scrollTop = view.top ?? 0;
    drawLines();
  },
});
$('body').addEventListener('scroll', () => trail.scrolled($('body').scrollTop), { passive: true });
let settling;
const watchCovers = new MutationObserver(() => { clearTimeout(settling); settling = setTimeout(trail.note, 60); }); // once all of a change is in
watchCovers.observe(document.body, { attributes: true, attributeFilter: ['class'] });
for (const id of ['viewer', 'reader', 'same', 'around', 'night', 'film', 'saver', 'layermenu', 'moremenu', 'tour', 'gift']) watchCovers.observe($(id), { attributes: true, attributeFilter: ['open', 'hidden'] });

// ---- The welcome tour --------------------------------------------------------
const TOURED = 'toured';
const tour = createTour({
  box: $('tour'), panel, narrow: () => innerWidth <= 760, ended: () => go(null, 'huts'),
  go(open, tab) { go(open, tab); if (innerWidth <= 760) snap(stops()[1]); },
});
/** Marks the tour as seen first, so that it never comes up twice by itself. False if this browser cannot remember that. */
function markToured() { try { localStorage.setItem(TOURED, '1'); return true; } catch { return false; } }
function startTour() {
  for (const [up, away] of Object.values(COVERS)) if (up()) away();
  markToured();
  tour.start();
}
/** Opens the tour for someone new. Whoever is signed in waits for their record to arrive first. */
function welcome() {
  if (account.email && account.status !== 'ok') return;
  let seen = true;
  try { seen = !!localStorage.getItem(TOURED); } catch { /* storage blocked, so it would come up at every visit */ }
  if (isNew(state, { seen, address: location.hash, open: ui.open }) && !Object.values(COVERS).some(([up]) => up()) && markToured()) startTour();
}

let drag = null;
grip.addEventListener('pointerdown', (e) => { drag = { y: e.clientY, h: panel.offsetHeight, moved: false }; grip.setPointerCapture(e.pointerId); });
grip.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (Math.abs(e.clientY - drag.y) > 4) drag.moved = true;
  if (!drag.moved) return;
  panel.classList.add('drag');
  const [lo, , hi] = stops();
  setHeight(`${Math.min(hi, Math.max(lo, drag.h + drag.y - e.clientY))}px`);
});
const nearest = () => stops().reduce((a, b) => (Math.abs(b - panel.offsetHeight) < Math.abs(a - panel.offsetHeight) ? b : a));
function letGo() {
  if (!drag) return;
  panel.classList.remove('drag');
  if (drag.moved) snap(nearest());
  grip.dataset.moved = drag.moved ? '1' : '';
  drag = null;
}
grip.addEventListener('pointerup', letGo);
grip.addEventListener('pointercancel', letGo);
grip.addEventListener('click', () => { // a tap steps through the sizes, which also works from a keyboard
  if (grip.dataset.moved) { grip.dataset.moved = ''; return; }
  const s = stops();
  snap(s[(s.indexOf(nearest()) + 1) % 3]);
});
addEventListener('resize', () => { if (ui.finding && !ui.open && innerWidth <= 760) setHeight(`${stops()[2]}px`); else setHeight(null); }); // some phones shrink the page for the keyboard, and the search needs the room
createWiden({ handle: $('widen'), panel, moving: () => map?.lean(), done: () => show('resize') });

async function start() {
  dress();
  holdForNames();
  loadArt().then(() => { if (!ui.open || ui.open.hut) draw(); });
  try { await load(); } catch { toast('Nothing will be saved', 'This browser is blocking storage.'); }
  fillPlaces(places, state.pins); drawCamps();
  recordHere();
  if (begin()) save().catch(() => {});
  const walking = look.today && !location.hash ? today.current(state.plans).find((p) => REGIONS.some((r) => r.id === p.region)) : null;
  if (walking) { ui.region = walking.region; openToday(walking); } else draw();
  startSync(hutIds, synced).then((problem) => problem && toast('Not signed in', problem), () => {});
  const topoHere = startTopo().catch(() => {});
  let after = () => { // what the first look at the map can do without
    after = () => {};
    import('./data/placenames.json').then((d) => { placeNames = d.default; if (isGap(hereId()) || ui.tab === 'tramps') draw(); }, () => {});
    walks.load();
    falls.load().then(() => names.drawMarks());
    waters.load();
    tides.load();
    araroa.load();
    dips.load();
    bridges.load();
    caves.load();
    coast.load();
    relics.load();
    trees.load();
    lost.load();
    korero.load();
    explorers.load();
    wrecks.load();
    strange.load();
    mystery.load();
    trout.load();
  };
  setTimeout(() => after(), 5000);
  atAddress();
  addEventListener('hashchange', atAddress);
  trail.start();
  welcome();
  listen(() => synced(true));
  alerts.load().catch(() => {});
  const freshen = () => { if (!document.hidden && !low.on) ready.quietly().catch(() => {}); };
  soon();
  setTimeout(freshen, 4000); // once the page itself has loaded
  for (const e of ['online', 'visibilitychange']) (e === 'online' ? window : document).addEventListener(e, freshen);
  for (const e of ['online', 'offline']) addEventListener(e, () => { if (ui.open?.ready) draw(); else if (!ui.open && ui.tab === 'weather') forecast.load(ui.region); });
  if (import.meta.env.PROD) navigator.serviceWorker?.register('/sw.js').then((r) => { if (!low.on) r.update().catch(() => {}); return Promise.all([navigator.serviceWorker.ready, mapUp]); }) // the browser can put off looking for a new version for a long time
    .then(() => {
    if (low.on) return;
    // The paintings and 3D maps are small beside the topo maps, so save them all unless data is short.
    const net = navigator.connection;
    if (!net?.saveData && net?.type !== 'cellular') saveFiles().catch(() => {});
    else for (const f of ['height.png', 'dawn2.webp', 'dawn.webp']) fetch(`/terrain/${ui.region}-${f}`).catch(() => {});
  }).catch(() => {});
  watchBattery(offerLow);
  if (low.on) {
    drawLowBar();
    await topoHere;
    if (packs) { await setTopo(true).catch(() => {}); need(hereId()).catch(() => {}); after(); mapIsUp(); return; }
  }
  await start3d();
  after(); mapIsUp();
}
let map3d = null; // the 3D map on its way, or here
/** Fetches the 3D map and shows the area it is to open on. In low battery mode it waits until that is turned off. */
const start3d = () => (map3d ??= open3d());
async function open3d() {
  try {
    const { createMap } = await import('./map.js'); // a large part of the site, so the panel is drawn before it runs
    map = createMap({ stage: $('stage'), marks: $('marks'), look, onTap: tapGround, onHover: lineUnder, onIce: () => drawLines(), onLook: lookedAt, onPick: tapHut, onEnd: tapEnd, onCamp: tapCamp, onTide: pickTide, onName: pickName, onFall: pickFall, onDip: pickDip, onBridge: pickBridge, onCave: pickCave, onCoast: pickCoast, onRelic: pickRelic, onLost: pickLost, onKorero: pickKorero, onStep: pickStep, onWreck: pickWreck, onTree: pickTree, onStrange: pickStrange, onSecret: pickSecret, onTrout: pickTrout, onPhotos: (ids) => album.look(ids, ids[0]), onPins: pins.pick, setThumb: album.setThumb, onWander: wander, onSee: rested, onDrag: () => gps.loose() });
    album.redrawMarks(); pins.redrawMarks();
    sunButton();
  } catch { $('load').textContent = 'This device cannot show the 3D map. Your huts and plans still work.'; return; }
  map.setHuts(huts);
  names.drawMarks(); waters.drawMarks(); falls.drawMarks(); dips.drawMarks(); bridges.drawMarks(); caves.drawMarks(); coast.drawMarks(); relics.drawMarks(); lost.drawMarks(); korero.drawMarks(); explorers.drawMarks(); steep.drawMarks(true); wrecks.drawMarks(); trees.drawMarks(); strange.drawMarks(); mystery.drawMarks(true); trout.drawMarks(); tides.drawMarks();
  drawCamps(); drawGuided(); if (look.iceage) iceAge.changed();
  showHere(gps.here, gps.follow);
    $('tilt').onclick = () => map.tilt();
  $('stage').addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (k) map.pan(...k); else if (e.key === '+' || e.key === '=') map.zoom(0.7); else if (e.key === '-') map.zoom(1.4); else return;
    e.preventDefault();
  });
  await setRegion(ui.gap ?? ui.region);
}
start();
