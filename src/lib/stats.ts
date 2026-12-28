import type { Session } from '../types';
import { WEEKDAYS, addDays, iso, parse, short, today } from './dates';

export type Mode = 'w' | 'm' | 'h' | 'y';
export type Bar = { key: string; name: string; tick: string; from: string; to: string; sec: number };
export type Period = { from: string; to: string; label: string; bars: Bar[]; total: number; average: number };

const weekStart = (d: Date) => addDays(d, -d.getDay());

/** Anchor date moved one period back or forward. */
export function step(mode: Mode, anchor: string, n: number) {
  const d = parse(anchor);
  if (mode === 'w') return iso(addDays(d, 7 * n));
  if (mode === 'h') return iso(addDays(d, 182 * n));
  return iso(new Date(d.getFullYear() + (mode === 'y' ? n : 0), d.getMonth() + (mode === 'm' ? n : 0), 1));
}

const between = (all: Session[], from: string, to: string) => all.reduce((n, s) => (s.date >= from && s.date <= to ? n + s.sec : n), 0);

/** Average per day, counting only days that have happened and none before the first record. */
export function dailyAverage(all: Session[], from: string, to: string) {
  if (!all.length) return 0;
  const first = all.reduce((a, s) => (s.date < a ? s.date : a), '9999'), now = today();
  const a = from > first ? from : first, b = to < now ? to : now;
  const days = Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5) + 1;
  return days > 0 ? between(all, a, b) / days : 0;
}

export function period(all: Session[], mode: Mode, anchor: string): Period {
  const d = parse(anchor), y = d.getFullYear(), m = d.getMonth(), bars: Bar[] = [];
  const add = (a: Date, b: Date, name: string, tick: string) => { const from = iso(a), to = iso(b); bars.push({ key: from, name, tick, from, to, sec: between(all, from, to) }); };
  let label = '';
  if (mode === 'w') {
    const s = weekStart(d), e = addDays(s, 6);
    for (let i = 0; i < 7; i++) { const x = addDays(s, i); add(x, x, short(x), WEEKDAYS[i]); }
    label = `${short(s)} ~ ${s.getMonth() === e.getMonth() ? e.getDate() + '일' : short(e)}`;
  } else if (mode === 'm') {
    const n = new Date(y, m + 1, 0).getDate();
    for (let i = 1; i <= n; i++) { const x = new Date(y, m, i); add(x, x, short(x), i % 7 === 1 ? String(i) : ''); }
    label = `${y}년 ${m + 1}월`;
  } else if (mode === 'h') {
    const s = addDays(weekStart(d), -175);
    let last = s.getMonth();
    for (let i = 0; i < 26; i++) {
      const x = addDays(s, i * 7), e = addDays(x, 6), mo = x.getMonth();
      add(x, e, `${short(x)} 주`, mo !== last ? mo + 1 + '월' : ''); last = mo;
    }
    label = `${short(s)} ~ ${short(addDays(s, 181))}`;
  } else {
    for (let i = 0; i < 12; i++) add(new Date(y, i, 1), new Date(y, i + 1, 0), `${y}년 ${i + 1}월`, String(i + 1));
    label = `${y}년`;
  }
  const from = bars[0].from, to = bars[bars.length - 1].to;
  return { from, to, label, bars, total: between(all, from, to), average: dailyAverage(all, from, to) };
}

/** Days in a row with prayer time, up to today (or yesterday, if today has none yet). */
export function streak(all: Session[]) {
  const days = new Set(all.map(s => s.date));
  let d = parse(today()), n = 0;
  if (!days.has(iso(d))) d = addDays(d, -1);
  while (days.has(iso(d))) { n++; d = addDays(d, -1); }
  return n;
}

/** Round axis steps, in seconds, with at most four lines. */
export function axis(max: number) {
  const steps = [1, 2, 5, 10, 15, 30, 60, 120, 180, 300, 600, 1200, 3000, 6000].map(m => m * 60);
  const by = steps.find(s => max <= s * 4) ?? Math.ceil(max / 4 / 36e4) * 36e4;
  const top = Math.max(1, Math.ceil(max / by));
  return Array.from({ length: top }, (_, i) => by * (i + 1));
}
