// A PDF of whole-page pictures, written by hand as there is so little to it. Every page is A4, so it prints at its true size.
const LONG = 841.89, SHORT = 595.276; // A4 in points

/** pages: [{ jpeg: Uint8Array, w, h, wide }], with w and h in pixels. Gives the file's bytes. */
export function pdfOf(pages, title = '') {
  const text = new TextEncoder(), out = [], starts = [];
  let size = 0;
  const put = (x) => { const b = typeof x === 'string' ? text.encode(x) : x; out.push(b); size += b.length; };
  const object = (n, head, data) => { starts[n] = size; put(`${n} 0 obj\n${head}\n`); if (data) { put('stream\n'); put(data); put('\nendstream\n'); } put('endobj\n'); };
  put('%PDF-1.4\n');
  put(Uint8Array.of(37, 226, 227, 207, 211, 10)); // tells programs that move files that this one is not text
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
  object(3, `<< /Title <FEFF${[...Array(title.length).keys()].map((i) => title.charCodeAt(i).toString(16).padStart(4, '0')).join('')}> >>`);
  pages.forEach(({ jpeg, w, h, wide }, i) => {
    const n = 4 + i * 3, [across, down] = wide ? [LONG, SHORT] : [SHORT, LONG], draw = text.encode(`q ${across} 0 0 ${down} 0 0 cm /Map Do Q`);
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${across} ${down}] /Resources << /XObject << /Map ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    object(n + 1, `<< /Length ${draw.length} >>`, draw);
    object(n + 2, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  });
  const table = size;
  put(`xref\n0 ${starts.length}\n0000000000 65535 f \n${starts.slice(1).map((s) => `${String(s).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${starts.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  const all = new Uint8Array(size);
  let at = 0;
  for (const b of out) { all.set(b, at); at += b.length; }
  return all;
}
