import type { Note, Session, Topic } from '../types';
import { colorOf } from './colors';
import { dur, nice } from './dates';

/* Lays prayer notes out on US Letter pages. The same pages are drawn on screen (ExportScreen) and into the PDF (pdf.ts),
   so the preview is what gets saved. Units are points, measured from the top left. */
export const PAGE = { w: 612, h: 792 };
export type Item =
  | { t: 'rect'; x: number; y: number; w: number; h: number; r: number; color: string }
  | { t: 'text'; x: number; y: number; size: number; bold: boolean; color: string; s: string }
  /** An emoji or other character the font lacks; drawn as a picture in the PDF. */
  | { t: 'pic'; x: number; y: number; size: number; w: number; color: string; s: string };
export type Page = Item[];
/** Width of a character at size 1, or null when the font does not have it. */
export type Measure = (char: string, bold: boolean) => number | null;

const BG = '#f2f2f7', CARD = '#ffffff', INK = '#000000', SOFT = '#68686e';
const M = 44, PAD = 20, BODY = 12, LINE = 20.5, BOTTOM = PAGE.h - 56, PIC = 1.25;
const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });
const chars = (s: string) => [...segmenter.segment(s)].map(x => x.segment);
const clean = (s: string) => s.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b\ufeff]/g, '').trim();

export type Letter = { notes: Note[]; sessions: Session[]; topics: Topic[]; title: string; when: string; single: boolean };
export function layout({ notes, sessions, topics, title, when, single }: Letter, measure: Measure): Page[] {
  const pages: Page[] = [];
  let page: Page = [], y = 0;
  const width = (s: string, size: number, bold = false) => chars(s).reduce((n, c) => n + (measure(c, bold) ?? PIC) * size, 0);
  const newPage = () => { page = [{ t: 'rect', x: 0, y: 0, w: PAGE.w, h: PAGE.h, r: 0, color: BG }]; pages.push(page); y = M; };
  const text = (s: string, x: number, base: number, size: number, color: string, bold = false) => {
    let run = '', start = x;
    const flush = () => { if (run) page.push({ t: 'text', x: start, y: base, size, bold, color, s: run }); run = ''; };
    for (const c of chars(s)) {
      const w = measure(c, bold);
      if (w === null) { flush(); page.push({ t: 'pic', x, y: base, size, w: PIC * size, color, s: c }); x += PIC * size; start = x; }
      else { run += c; x += w * size; }
    }
    flush();
  };
  /** Breaks at spaces, and inside a word only when the word alone is wider than the line. */
  const wrap = (s: string, max: number) => s.split('\n').flatMap(par => {
    const out: string[] = [];
    let line = '';
    for (const word of par.split(/(?<= )/)) {
      if (width((line + word).trimEnd(), BODY) <= max) { line += word; continue; }
      if (line) { out.push(line.trimEnd()); line = ''; }
      for (const c of chars(word)) { if (width((line + c).trimEnd(), BODY) > max) { out.push(line); line = ''; } line += c; }
    }
    out.push(line.trimEnd());
    return out;
  });

  newPage();
  // heading, with the calendar's stacked layers as its mark
  const used = topics.filter(t => notes.some(n => n.topic === t.id)).slice(0, 5);
  used.forEach((t, i) => page.push({ t: 'rect', x: PAGE.w - M - 46, y: M + 40 - i * 9, w: 46, h: 6, r: 3, color: colorOf(t.color) }));
  text(title, M, M + 28, 30, INK, true);
  text(when, M, M + 52, 13, SOFT);
  const sec = sessions.reduce((n, s) => n + s.sec, 0);
  text(`노트 ${notes.length}개${sec ? ` · 기도한 시간 ${dur(sec)}` : ''}`, M, M + 71, 11, SOFT);
  y = M + 96;

  const rank = (n: Note) => { const i = topics.findIndex(t => t.id === n.topic); return i < 0 ? 999 : i; };
  const sorted = [...notes].sort((a, b) => a.date.localeCompare(b.date) || rank(a) - rank(b) || a.at - b.at), inner = PAGE.w - 2 * M - 2 * PAD;
  let date = '';
  for (const n of sorted) {
    const topic = topics.find(t => t.id === n.topic), label = single ? 0 : 22, lines = wrap(clean(n.text), inner);
    const head = n.date === date ? 0 : 30, least = head + 32 + label + Math.min(lines.length, 2) * LINE;
    if (y + least > BOTTOM) newPage();
    if (head) { date = n.date; text(nice(n.date), M + 4, y + 16, 12.5, INK, true); y += head - 4; }
    for (let from = 0; from < lines.length;) {
      if (from) newPage();
      let count = Math.min(lines.length - from, Math.max(1, Math.floor((BOTTOM - y - 32 - label) / LINE)));
      if (lines.length - from - count === 1 && count > 2) count--; // never leave one line alone on the next page
      page.push({ t: 'rect', x: M, y, w: PAGE.w - 2 * M, h: 32 + label + count * LINE - 4, r: 18, color: CARD });
      let base = y + 16 + 11;
      if (label) {
        page.push({ t: 'rect', x: M + PAD, y: base - 8, w: 8, h: 8, r: 4, color: colorOf(topic?.color) });
        text((topic?.name ?? '탭 없음') + (from ? ' (이어서)' : ''), M + PAD + 14, base, 11, INK, true);
        base += label;
      }
      for (let i = 0; i < count; i++) if (lines[from + i]) text(lines[from + i], M + PAD, base + i * LINE, BODY, INK);
      y += 32 + label + count * LINE - 4 + 10; from += count;
    }
    y += 0;
  }
  pages.forEach((p, i) => { page = p; const s = `${i + 1} / ${pages.length}`; text(s, (PAGE.w - width(s, 10)) / 2, PAGE.h - 28, 10, SOFT); });
  return pages;
}
