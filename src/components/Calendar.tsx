import { useMemo, useRef } from 'react';
import { colorOf, cssColor } from '../lib/colors';
import { WEEKDAYS, iso, nice } from '../lib/dates';
import type { Note, Topic } from '../types';
import { Icon } from './ui';

type Props = { notes: Note[]; topics: Topic[]; ym: [number, number]; setYm: (v: [number, number]) => void; picked: string; pick: (day: string | null) => void; now: string };
export function Calendar({ notes, topics, ym: [y, m], setYm, picked, pick, now }: Props) {
  const key = iso(new Date(y, m, 1)).slice(0, 7), touch = useRef<[number, number] | null>(null);
  const by = useMemo(() => {
    const o: Record<string, Note[]> = {}, rank = (id: string) => topics.findIndex(t => t.id === id);
    for (const p of notes) if (p.date.startsWith(key)) (o[p.date] ??= []).push(p);
    for (const k in o) o[k].sort((a, b) => rank(a.topic) - rank(b.topic));
    return o;
  }, [notes, topics, key]);
  const go = (n: number) => { const t = new Date(y, m + n); setYm([t.getFullYear(), t.getMonth()]); };
  const days = Object.keys(by).length, all = Object.values(by).flat().length;
  return <section className="card cal" aria-label="달력"
    onTouchStart={e => { touch.current = [e.touches[0].clientX, e.touches[0].clientY]; }}
    onTouchEnd={e => {
      if (!touch.current) return;
      const t = e.changedTouches[0], dx = t.clientX - touch.current[0], dy = t.clientY - touch.current[1];
      touch.current = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1);
    }}>
    <div className="head"><h2>{y}년 {m + 1}월</h2><button className="txt" onClick={() => pick(null)}>오늘</button>
      <button className="ic" aria-label="이전 달" onClick={() => go(-1)}><Icon n="left" /></button><button className="ic" aria-label="다음 달" onClick={() => go(1)}><Icon n="right" /></button></div>
    <div className="g7 wk" aria-hidden="true">{WEEKDAYS.map(w => <span key={w}>{w}</span>)}</div>
    <div className="g7">{Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
      const s = iso(new Date(y, m, i + 1)), ps = by[s] ?? [];
      return <button key={s} className={'d' + (s === now ? ' now' : '')} aria-pressed={s === picked} aria-label={nice(s) + (ps.length ? `, 노트 ${ps.length}개` : '')}
        style={i ? undefined : { gridColumnStart: new Date(y, m, 1).getDay() + 1 }} onClick={() => pick(s)}><b>{i + 1}</b>
        <span className="lay">{ps.slice(0, 4).map(p => <i key={p.id} style={cssColor(colorOf(topics.find(t => t.id === p.topic)?.color))} />)}</span></button>;
    })}</div>
    <p className="sum">{days ? `${days}일 동안 노트 ${all}개가 쌓였어요` : '이번 달에 쌓인 노트가 아직 없어요'}</p>
  </section>;
}
