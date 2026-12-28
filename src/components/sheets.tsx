import type { ReactNode } from 'react';
import { COLOR_IDS } from '../lib/colors';
import { today } from '../lib/dates';
import type { Topic } from '../types';
import { Dot, Icon, Sheet, TopicChips } from './ui';

export type TopicForm = { kind: 'topic'; id?: string; name: string; color: string; dirty?: boolean };
export type SessionForm = { kind: 'session'; id?: string; date: string; h: string; m: string; topic: string; dirty?: boolean };
type Props<T> = { s: T; set: (s: T) => void; topics: Topic[]; save: () => void; remove: () => void; close: () => void };
const composing = (e: React.KeyboardEvent) => e.nativeEvent.isComposing;
const Line = ({ label, children }: { label: string; children: ReactNode }) => <label className="ln">{label}{children}</label>;

export function TopicSheet({ s, set, topics, save, remove, close, move }: Props<TopicForm> & { move: (n: number) => void }) {
  const i = topics.findIndex(t => t.id === s.id), up = (o: Partial<TopicForm>) => set({ ...s, ...o, dirty: true });
  return <Sheet title={s.id ? '탭 편집' : '새 탭'} close={close} dirty={s.dirty} canOk={!!s.name.trim()} ok={save}>
    <div className="grp"><input id="tname" className="name" data-focus={s.id ? undefined : ''} aria-label="탭 이름" placeholder="이름" maxLength={20} autoComplete="off" value={s.name} onChange={e => up({ name: e.target.value })}
      onKeyDown={e => { if (e.key === 'Enter' && !composing(e) && s.name.trim()) save(); }} /></div>
    <div className="grp sws" role="group" aria-label="색">{COLOR_IDS.map((k, n) => <button key={k} aria-label={`색 ${n + 1}`} aria-pressed={k === s.color} onClick={() => up({ color: k })}><Dot color={k} /></button>)}</div>
    {s.id && <><div className="grp"><div className="ln">순서<span style={{ display: 'flex' }}><button className="ic" aria-label="앞으로" disabled={i <= 0} onClick={() => move(-1)}><Icon n="left" /></button><button className="ic" aria-label="뒤로" disabled={i < 0 || i >= topics.length - 1} onClick={() => move(1)}><Icon n="right" /></button></span></div></div>
      <button className="del" onClick={remove}>탭 삭제</button></>}</Sheet>;
}

export const formSec = (s: SessionForm) => Math.round((Number(s.h) || 0) * 3600 + (Number(s.m) || 0) * 60);
export function SessionSheet({ s, set, topics, save, remove, close }: Props<SessionForm>) {
  const up = (o: Partial<SessionForm>) => set({ ...s, ...o, dirty: true }), sec = formSec(s);
  const num = (id: string, label: string, v: string, max: number, put: (v: string) => void) =>
    <Line label={label}><input id={id} className="n" type="number" inputMode="numeric" min={0} max={max} value={v} onChange={e => put(e.target.value)} /></Line>;
  return <Sheet title={s.id ? '기도 시간 수정' : '기도 시간 추가'} close={close} dirty={s.dirty} canOk={!!s.date && (sec > 0 || (!!s.id && !s.dirty)) && sec <= 86400 && Number(s.h) >= 0 && Number(s.m) >= 0} ok={save}>
    <div className="grp">{num('sh', '시간', s.h, 24, h => up({ h }))}{num('sm', '분', s.m, 59, m => up({ m }))}
      <Line label="날짜"><input id="sdate" type="date" value={s.date} max={today()} onChange={e => up({ date: e.target.value })} /></Line></div>
    <TopicChips topics={topics} value={s.topic} set={topic => up({ topic })} none="전체 기도" />
    {s.id && <button className="del" onClick={remove}>기록 삭제</button>}</Sheet>;
}
