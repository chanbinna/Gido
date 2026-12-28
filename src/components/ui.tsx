import { useEffect, useRef, useState, type ReactNode } from 'react';
import { colorOf, cssColor } from '../lib/colors';
import { clock } from '../lib/dates';
import type { Timer, Topic } from '../types';

const PATH = {
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18', down: 'M5 9l7 7 7-7',
  pen: 'M4 20l1-4L16 5l3 3L8 19z', play: 'M8 5.5v13l10.5-6.5z', book: 'M12 7c-2-1.7-5-2-8-1.5V18c3-.5 6-.2 8 1.5 2-1.700 5-2 8-1.500V5.500C17 5 14 5.300 12 7zM12 7v12.500',
  bars: 'M5 20v-7M12 20V5M19 20V10', gear: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500v5M8 14.500v5', finger: 'M12 10a2 2 0 0 0-2 2c0 1.020-.1 2.510-.26 4M14 13.120c0 2.380 0 6.380-1 8.880M17.290 21.020c.12-.6.43-2.300.5-3.020M2 12a10 10 0 0 1 18-6M2 16h.01M21.800 16c.2-2 .131-5.354 0-6M5 19.500C5.500 18 6 15 6 12a6 6 0 0 1 .34-2M8.650 22c.21-.66.45-1.320.57-2M9 6.800a6 6 0 0 1 9 5.200v2', note: 'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0a2.500 2.500 0 0 1 5 0M19 16a2.500 2.500 0 1 1-5 0a2.500 2.500 0 0 1 5 0', share: 'M12 15V4M8 7.500L12 3.500l4 4M6 11H5v9h14v-9h-1', trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13', back: 'M9 6h11v12H9l-6-6zM12.500 9.500l4 5M16.500 9.500l-4 5',
};
export const Icon = ({ n, s = 22 }: { n: keyof typeof PATH; s?: number }) =>
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={n === 'finger' ? 1.7 : 2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATH[n]} /></svg>;

export const Dot = ({ color }: { color?: string }) => <span className="dot" style={cssColor(colorOf(color))} />;

export function Seg<T extends string>({ value, set, items, label, wide }: { value: T; set: (v: T) => void; items: [T, string][]; label: string; wide?: boolean }) {
  return <div className={'seg' + (wide ? ' fl' : '')} role="group" aria-label={label}>
    {items.map(([v, t]) => <button key={v} aria-pressed={v === value} onClick={() => set(v)}>{t}</button>)}</div>;
}
/** Tab choice as chips. With `none`, "no tab" is a choice too. */
export function TopicChips({ topics, value, set, none }: { topics: Topic[]; value: string; set: (id: string) => void; none?: string }) {
  return <div className="wrap" role="group" aria-label="탭">
    {none && <button className="chip" aria-pressed={!value} onClick={() => set('')}>{none}</button>}
    {topics.map(t => <button key={t.id} className="chip" aria-pressed={t.id === value} onClick={() => set(t.id)}><Dot color={t.color} />{t.name}</button>)}</div>;
}

type SheetProps = { title: string; close: () => void; ok?: () => void; canOk?: boolean; dirty?: boolean; cls?: string; left?: 'x' | 'down' | 'left'; children: ReactNode };
export function Sheet({ title, close, ok, canOk, dirty, cls, left = 'x', children }: SheetProps) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => { d.current!.showModal(); d.current!.querySelector<HTMLElement>('[data-focus]')?.focus(); }, []);
  return <dialog ref={d} className={cls} aria-label={title} onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.target === d.current && !dirty) close(); }}>
    <div className="sh"><div className="shh"><button className="rnd" aria-label="닫기" onClick={close}><Icon n={left} /></button><h2>{title}</h2>
      {ok ? <button className="rnd ok" aria-label="저장" disabled={!canOk} onClick={ok}><Icon n="check" /></button> : <span style={{ width: 44 }} />}</div>{children}</div></dialog>;
}

export const elapsed = (t: Timer) => t.acc + (t.since ? Math.max(0, Date.now() - t.since) : 0);
/** Counts from saved times, so it stays right after the screen sleeps or the app closes. */
export function Elapsed({ timer }: { timer: Timer }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!timer.since) return;
    const i = setInterval(() => tick(n => n + 1), 250);
    return () => clearInterval(i);
  }, [timer.since]);
  return <>{clock(elapsed(timer))}</>;
}
