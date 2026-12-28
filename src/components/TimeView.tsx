import { useMemo, useState } from 'react';
import { colorOf, cssColor } from '../lib/colors';
import { addDays, dur, iso, nice, parse, short } from '../lib/dates';
import { axis, dailyAverage, period, step, streak, type Mode } from '../lib/stats';
import type { Session } from '../types';
import type { Store } from '../useStore';
import { Dot, Elapsed, Icon, Seg } from './ui';

const time = (ms: number) => new Date(ms).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });

type Props = { store: Store; now: string; start: () => void; showTimer: () => void; add: () => void; edit: (s: Session) => void };
export function TimeView({ store, now, start, showTimer, add, edit }: Props) {
  const { sessions, topics, timer } = store;
  const [mode, setMode] = useState<Mode>('w'), [at, setAt] = useState<string | null>(null), [sel, setSel] = useState(''), [shown, setShown] = useState(20);
  const anchor = at ?? now, p = useMemo(() => period(sessions, mode, anchor), [sessions, mode, anchor]);
  const bar = p.bars.find(b => b.key === sel), from = bar?.from ?? p.from, to = bar?.to ?? p.to;
  const rows = sessions.filter(s => s.date >= from && s.date <= to), lines = axis(Math.max(...p.bars.map(b => b.sec), 240)), top = lines[lines.length - 1];
  const go = (n: number) => { setAt(step(mode, anchor, n)); setSel(''); };
  const name = (id: string) => (id ? topics.find(t => t.id === id)?.name ?? '탭 없음' : '전체 기도');

  const w = parse(now), week = addDays(w, -w.getDay()), thisWeek = dailyAverage(sessions, iso(week), now), lastWeek = dailyAverage(sessions, iso(addDays(week, -7)), iso(addDays(week, -1)));
  const best = Math.max(thisWeek, lastWeek), diff = Math.round((thisWeek - lastWeek) / 60), days = streak(sessions);
  const todaySec = sessions.reduce((n, s) => (s.date === now ? n + s.sec : n), 0), total = sessions.reduce((n, s) => n + s.sec, 0);
  const by = [...rows.reduce((m, s) => m.set(topics.some(t => t.id === s.topic) || !s.topic ? s.topic : '?', (m.get(topics.some(t => t.id === s.topic) || !s.topic ? s.topic : '?') ?? 0) + s.sec), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

  return <div className="tv">
    <section className="card go"><div><p>{timer ? (timer.since ? '기도하는 중' : '잠시 멈춤') : '오늘 기도한 시간'}</p><span className="num">{timer ? <Elapsed timer={timer} /> : dur(todaySec)}</span></div>
      <button onClick={timer ? showTimer : start}>{timer ? '열기' : '시작'}</button></section>

    <section className="card chart" aria-label="기도 시간 그래프">
      <Seg wide label="기간" value={mode} set={m => { setMode(m); setAt(null); setSel(''); setShown(20); }} items={[['w', '주'], ['m', '월'], ['h', '6개월'], ['y', '년']]} />
      <div className="ch"><div aria-live="polite"><p>{bar ? bar.name : '하루 평균'}</p><span className="num">{dur(bar ? bar.sec : p.average)}</span><p><span>{p.label}</span>{!bar && <> <span>· 모두 {dur(p.total)}</span></>}</p></div>
        <button className="ic" aria-label="이전 기간" onClick={() => go(-1)}><Icon n="left" /></button><button className="ic" aria-label="다음 기간" disabled={p.to >= now} onClick={() => go(1)}><Icon n="right" /></button></div>
      <div className="plot">{lines.map(l => <div key={l} className="gl" style={{ bottom: `${(l / top) * 100}%` }}><span>{dur(l)}</span></div>)}
        <div className={'bars' + (bar ? ' sel' : '')}>{p.bars.map(b => <button key={b.key} title={`${b.name} ${dur(b.sec)}`} aria-label={`${b.name} ${dur(b.sec)}`} aria-pressed={b.key === sel} onClick={() => setSel(b.key === sel ? '' : b.key)}>
          <i style={{ height: b.sec ? `max(3px,${(b.sec / top) * 100}%)` : 0 }} /></button>)}</div></div>
      <div className="xl" aria-hidden="true">{p.bars.map(b => <span key={b.key}>{b.tick}</span>)}</div>
    </section>

    <div className="two"><section className="card stat"><p>연속으로 기도한 날</p><b>{days}일</b></section><section className="card stat"><p>지금까지 쌓인 시간</p><b>{dur(total)}</b></section></div>

    {best > 0 && <section className="card cmp"><h3>{lastWeek === 0 ? `이번 주에는 하루 평균 ${dur(thisWeek)} 기도했어요.` : diff === 0 ? '이번 주와 지난주의 하루 평균 기도 시간이 비슷해요.' : `이번 주 하루 평균 기도 시간이 지난주보다 ${dur(Math.abs(diff) * 60)} ${diff > 0 ? '늘었어요' : '적어요'}.`}</h3>
      <p className="m">{dur(thisWeek)}<small>이번 주 하루 평균</small></p><div className="tr" style={cssColor('var(--time)')}><i style={{ width: `${(thisWeek / best) * 100}%` }} /></div>
      <p className="m">{dur(lastWeek)}<small>지난주 하루 평균</small></p><div className="tr" style={cssColor('#8e8e93')}><i style={{ width: `${(lastWeek / best) * 100}%` }} /></div></section>}

    {by.length > 0 && <section className="card by"><h3>탭별 기도 시간</h3>{by.map(([id, sec]) => { const color = topics.find(t => t.id === id)?.color; return <div key={id}><div className="k"><Dot color={color} /><span>{id === '?' ? '탭 없음' : name(id)}</span><b>{dur(sec)}</b></div>
      <div className="tr" style={cssColor(colorOf(color))}><i style={{ width: `${(sec / by[0][1]) * 100}%` }} /></div></div>; })}</section>}

    <section><div className="rh"><h2>{bar ? `${bar.name} 기록` : '기록'}</h2><button className="txt" onClick={add}>직접 추가</button></div>
      <div className="card">{rows.length ? rows.slice(0, shown).map(s => <button key={s.id} className="rec" onClick={() => edit(s)}><Dot color={topics.find(t => t.id === s.topic)?.color} /><span>{name(s.topic)}<small>{mode === 'w' ? nice(s.date) : short(parse(s.date))}{s.start > 0 && ` ${time(s.start)}`}</small></span><b>{dur(s.sec)}</b></button>)
        : <div className="empty">이 기간에는 기도 시간 기록이 없어요</div>}</div>
      {rows.length > shown && <button className="txt" onClick={() => setShown(shown + 50)}>기록 더 보기</button>}</section>
  </div>;
}
