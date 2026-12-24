// Which painting of a hut to show: by day, at night with the lamp lit, or under snow, to match the light on the map.
export const ART = `${import.meta.env?.BASE_URL ?? '/'}art/`;
export const SNOW = 700; // metres: where the map's own snow starts

let now = { night: false, snowLine: null };
/** Turns the map's sky, or just the height of the sun, into a mood. */
export const moodOf = (sky) => ({ night: sky.alt < -4, snowLine: sky.snowLine ?? (sky.weather === 'snow' ? SNOW : null) });
const folder = (alt, m) => (m.night ? 'night' : m.snowLine !== null && alt >= m.snowLine ? 'snow' : 'huts');
/** Where the painting of a hut is, in the mood of the moment or a given one. */
export const paintingOf = (hut, mood = now) => `${ART}${folder(hut.alt, mood)}/${hut.id}.webp`;

/** Changes the mood, and every painting already on the page with it. */
export function setMood(mood) {
  if (mood.night === now.night && mood.snowLine === now.snowLine) return;
  now = mood;
  for (const el of document.querySelectorAll('image[data-hut]')) {
    const to = paintingOf({ id: el.dataset.hut, alt: +el.dataset.alt });
    if (el.getAttribute('href') === to) continue;
    el.setAttribute('href', to);
    el.animate?.([{ opacity: 0.15 }, { opacity: 1 }], 700);
  }
}
/** A painting that has not been saved gives way to the daytime one. */
export function mendPaintings() {
  addEventListener('error', (e) => {
    const el = e.target;
    if (!el?.matches?.('image[data-hut]')) return;
    const day = `${ART}huts/${el.dataset.hut}.webp`;
    if (el.getAttribute('href') !== day) el.setAttribute('href', day);
  }, true);
}
