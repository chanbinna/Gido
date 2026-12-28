import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFImage } from 'pdf-lib';
import { PAGE, type Measure, type Page } from './letter';

/* Loaded only when someone opens the export screen: the fonts and PDF code are large. */
export type Fonts = { regular: ArrayBuffer; bold: ArrayBuffer; measure: Measure };
/* fontkit loses glyphs when it writes a small subset: it stores halved offsets, though glyph lengths can be odd.
   Choosing the long offset format up front avoids that. Check the saved PDF, not just the preview, if this is changed. */
const safeFontkit = { ...fontkit, create(data: never, name?: never) {
  const font = (fontkit as any).create(data, name), createSubset = font.createSubset.bind(font);
  font.createSubset = () => {
    const subset = createSubset(), add = subset._addGlyph;
    if (add) subset._addGlyph = function (id: number) { this.loca.version = 1; return add.call(this, id); };
    return subset;
  };
  return font;
} };
const FEATURES = { liga: false, calt: false, kern: false };

let cached: Promise<Fonts> | null = null;
export function loadFonts() {
  cached ??= (async () => {
    const get = async (n: string) => { const r = await fetch(`fonts/Pretendard-${n}.ttf`); if (!r.ok) throw new Error('font ' + r.status); return r.arrayBuffer(); };
    const [regular, bold] = await Promise.all([get('Regular'), get('SemiBold')]);
    await Promise.all([['400', regular], ['600', bold]].map(async ([weight, data]) => document.fonts.add(await new FontFace('GidoLetter', data as ArrayBuffer, { weight: weight as string }).load())));
    const faces = [regular, bold].map(b => fontkit.create(new Uint8Array(b) as never) as any), seen = [new Map<string, number | null>(), new Map<string, number | null>()];
    const measure: Measure = (c, b) => {
      const i = b ? 1 : 0;
      if (!seen[i].has(c)) {
        const points = [...c].map(x => x.codePointAt(0)!), f = faces[i];
        seen[i].set(c, points.every(p => f.hasGlyphForCodePoint(p)) ? points.reduce((n, p) => n + f.glyphForCodePoint(p).advanceWidth, 0) / f.unitsPerEm : null);
      }
      return seen[i].get(c)!;
    };
    return { regular, bold, measure };
  })().catch(e => { cached = null; throw e; });
  return cached;
}

const color = (hex: string) => { const n = parseInt(hex.slice(1), 16); return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
async function picture(s: string, ink: string) {
  const c = document.createElement('canvas'), x = c.getContext('2d')!;
  c.width = c.height = 160; x.font = '112px sans-serif'; x.fillStyle = ink; x.textAlign = 'center'; x.fillText(s, 80, 120, 156);
  return new Uint8Array(await (await new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('canvas'))), 'image/png'))).arrayBuffer());
}

export async function makePdf(pages: Page[], fonts: Fonts, title: string) {
  const pdf = await PDFDocument.create(), pics = new Map<string, PDFImage>();
  pdf.registerFontkit(safeFontkit as never);
  pdf.setTitle(title); pdf.setLanguage('ko');
  const [regular, bold] = await Promise.all([fonts.regular, fonts.bold].map(f => pdf.embedFont(f, { subset: true, features: FEATURES })));
  for (const items of pages) {
    const p = pdf.addPage([PAGE.w, PAGE.h]);
    for (const i of items) {
      if (i.t === 'text') p.drawText(i.s, { x: i.x, y: PAGE.h - i.y, size: i.size, font: i.bold ? bold : regular, color: color(i.color) });
      else if (i.t === 'pic') {
        const key = i.s + i.color;
        if (!pics.has(key)) pics.set(key, await pdf.embedPng(await picture(i.s, i.color)));
        const side = i.size * 160 / 112; // baseline sits at 120 of 160
        p.drawImage(pics.get(key)!, { x: i.x + (i.w - side) / 2, y: PAGE.h - i.y - side * 40 / 160, width: side, height: side });
      } else if (!i.r) p.drawRectangle({ x: i.x, y: PAGE.h - i.y - i.h, width: i.w, height: i.h, color: color(i.color) });
      else {
        const { w, h } = i, r = Math.min(i.r, w / 2, h / 2);
        p.drawSvgPath(`M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`, { x: i.x, y: PAGE.h - i.y, color: color(i.color), borderWidth: 0 });
      }
    }
  }
  return new Blob([await pdf.save() as BlobPart], { type: 'application/pdf' });
}
