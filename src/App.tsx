import { useEffect, useRef, useState } from 'react';
import { PinSheet, SettingsSheet } from './components/Pin';
import { ExportScreen } from './components/ExportScreen';
import { MusicSheet } from './components/MusicSheet';
import { NoteEditor, unsaved, type NoteRef } from './components/NoteEditor';
import { NotesView } from './components/NotesView';
import { SessionSheet, TopicSheet, formSec, type SessionForm, type TopicForm } from './components/sheets';
import { TimeView } from './components/TimeView';
import { TimerScreen } from './components/TimerScreen';
import { Elapsed, Icon, elapsed } from './components/ui';
import { hot } from './hot';
import { COLOR_IDS } from './lib/colors';
import { playAtStart } from './lib/music';
import { mem } from './lib/mem';
import { dur, iso, today } from './lib/dates';
import type { Session, Timer } from './types';
import { body, newId, type Store } from './useStore';

export type SheetState = ({ kind: 'note'; back?: boolean } & NoteRef) | TopicForm | SessionForm | { kind: 'timer' | 'settings' | 'pin' | 'music' | 'export' };

export function App({ store, lock }: { store: Store; lock: () => void }) {
  const { backend, topics, notes, sessions, timer, music, save, toast, setToast } = store, boot = hot.state;
  const [page, setPage] = useState(boot.page ?? 'pray'), [tab, setTab] = useState(boot.tab ?? ''), [view, setView] = useState(boot.view ?? 'day');
  const [sel, setSel] = useState<string | null>(boot.sel ?? null); // null = today
  const [sheet, setSheet] = useState<SheetState | null>(boot.sheet ?? null), [now, setNow] = useState(today());
  useEffect(() => { const i = setInterval(() => setNow(today()), 30000); return () => clearInterval(i); }, []);
  useEffect(() => { hot.state = { page, tab, view, sel, sheet }; }, [page, tab, view, sel, sheet]);
  const topicOf = (id: string) => topics.find(t => t.id === id), active = topicOf(tab) ? tab : '', close = () => setSheet(null);

  /* notes */
  const openNote = (r: NoteRef, back = false) => { mem('pick', r.topic); setSheet({ kind: 'note', ...r, back }); };
  const write = () => {
    const date = view === 'day' && sel ? sel : now, last = topicOf(mem('pick')) ?? topics[0];
    const topic = active || (topics.find(t => !notes.some(n => n.topic === t.id && n.date === date)) ?? last)?.id;
    topic ? openNote({ topic, date }) : newTopic();
  };
  useEffect(() => { const u = unsaved(); if (u && !boot.sheet) openNote({ topic: u.topic, date: u.date }); }, []);

  /* tabs */
  const newTopic = () => setSheet({ kind: 'topic', name: '', color: COLOR_IDS.find(k => !topics.some(t => t.color === k)) ?? COLOR_IDS[topics.length % COLOR_IDS.length] });
  const saveTopic = async (s: TopicForm) => {
    const name = s.name.trim(), id = s.id ?? newId(); close();
    if (s.id) { if (!await save(() => backend.update('topics', id, { name, color: s.color }))) setSheet(s); }
    else if (await save(() => backend.set('topics', id, { name, color: s.color, order: Math.max(-1, ...topics.map(t => t.order)) + 1 }))) { setTab(id); setView('all'); } else setSheet(s);
  };
  const removeTopic = async (id?: string) => {
    const t = topicOf(id ?? ''); close();
    if (t && await save(() => backend.remove('topics', t.id))) { setTab(''); setView('day'); setToast({ msg: '탭을 지웠어요. 노트는 전체에 있어요', label: '되돌리기', fn: () => save(() => backend.set('topics', t.id, body(t))) }); }
  };
  const moving = useRef(false);
  const move = async (id: string, n: number) => {
    const a = topics.map(t => t.id), i = a.indexOf(id), j = i + n;
    if (moving.current || i < 0 || j < 0 || j >= a.length) return;
    moving.current = true; [a[i], a[j]] = [a[j], a[i]];
    await save(() => Promise.all(a.map((x, k) => (topicOf(x)!.order === k ? null : backend.update('topics', x, { order: k }))))); moving.current = false;
  };

  /* stopwatch: only start and pause times are saved, so it keeps counting while the app is closed */
  const busy = useRef(false);
  const once = async (job: () => Promise<unknown>) => { if (busy.current) return; busy.current = true; try { await job(); } finally { busy.current = false; } };
  const putTimer = (t: Timer) => save(() => backend.set('settings', 'timer', t));
  const start = () => once(async () => { const t = Date.now();
    if (timer) return setSheet({ kind: 'timer' });
    if (await putTimer({ start: t, since: t, acc: 0, topic: page === 'pray' ? active : '' })) { setSheet({ kind: 'timer' }); playAtStart(music); }
  });
  const toggle = () => once(async () => { if (timer) await putTimer(timer.since ? { ...timer, acc: elapsed(timer), since: 0 } : { ...timer, since: Date.now() }); });
  const finish = () => once(async () => {
    if (!timer) return;
    const sec = Math.round(elapsed(timer) / 1000), id = 's' + timer.start; // same id if this is retried
    const s: Session = { id, topic: timer.topic, date: iso(new Date(timer.start)), start: timer.start, sec };
    if (sec > 0 && !await save(() => backend.set('sessions', id, body(s)))) return;
    if (!await save(() => backend.remove('settings', 'timer'))) return;
    close();
    if (sec > 0) setToast({ msg: `${dur(sec)} 기도했어요`, label: '수정', fn: () => openSession(s) });
  });
  const openSession = (s: Session) => setSheet({ kind: 'session', id: s.id, date: s.date, h: String(Math.floor(s.sec / 3600)), m: String(Math.floor(s.sec / 60) % 60), topic: s.topic });
  const saveSession = async (s: SessionForm) => {
    const old = sessions.find(x => x.id === s.id), sec = old && Math.floor(old.sec / 60) * 60 === formSec(s) ? old.sec : formSec(s); close();
    if (sec > 0 && !await save(() => (s.id ? backend.update('sessions', s.id, { date: s.date, topic: s.topic, sec }) : backend.set('sessions', newId(), { date: s.date, topic: s.topic, sec, start: 0 })))) setSheet(s);
  };
  const removeSession = async (id?: string) => {
    const s = sessions.find(x => x.id === id); close();
    if (s && await save(() => backend.remove('sessions', s.id))) setToast({ msg: '기록을 지웠어요', label: '되돌리기', fn: () => save(() => backend.set('sessions', s.id, body(s))) });
  };

  return <div className="app">
    <header className="bar"><h1>{page === 'pray' ? '기도' : '기도 시간'}</h1>
      <button id="timer" className={'pill' + (timer ? ' on' : '')} onClick={timer ? () => setSheet({ kind: 'timer' }) : start}>{timer ? <Elapsed timer={timer} /> : <><Icon n="play" s={18} />시작</>}</button>
      <button className="rnd" aria-label="설정" onClick={() => setSheet({ kind: 'settings' })}><Icon n="gear" /></button></header>
    {page === 'pray' ? <NotesView {...{ store, now, tab, setTab, view, setView, sel, setSel, newTopic }} open={openNote} editTopic={t => setSheet({ kind: 'topic', id: t.id, name: t.name, color: t.color })} />
      : <TimeView store={store} now={now} start={start} showTimer={() => setSheet({ kind: 'timer' })} edit={openSession} add={() => setSheet({ kind: 'session', date: now, h: '0', m: '', topic: '' })} />}
    <div className="dock"><nav className="tabbar" aria-label="화면">
      <button aria-pressed={page === 'pray'} onClick={() => { setPage('pray'); scrollTo(0, 0); }}><Icon n="book" s={24} />노트</button>
      <button aria-pressed={page === 'time'} onClick={() => { setPage('time'); scrollTo(0, 0); }}><Icon n="bars" s={24} />시간</button></nav>
      {page === 'pray' && <button id="write" className="big round" aria-label="노트 적기" onClick={write}><Icon n="pen" s={24} /></button>}</div>
    {toast && <div className="toast" role="status">{toast.msg}{toast.fn && <button onClick={() => { setToast(null); toast.fn!(); }}>{toast.label}</button>}</div>}
    {sheet?.kind === 'note' && <NoteEditor store={store} at={sheet} go={r => openNote(r, sheet.back)} close={() => setSheet(sheet.back && timer ? { kind: 'timer' } : null)} />}
    {sheet?.kind === 'topic' && <TopicSheet s={sheet} set={setSheet} topics={topics} save={() => saveTopic(sheet)} remove={() => removeTopic(sheet.id)} move={n => move(sheet.id!, n)} close={close} />}
    {sheet?.kind === 'session' && <SessionSheet s={sheet} set={setSheet} topics={topics} save={() => saveSession(sheet)} remove={() => removeSession(sheet.id)} close={close} />}
    {sheet?.kind === 'timer' && timer && <TimerScreen timer={timer} music={music} now={now} topics={topics} notes={notes} open={r => openNote(r, true)} close={close} change={o => putTimer({ ...timer, ...o })} toggle={toggle} finish={finish} />}
    {sheet?.kind === 'settings' && <SettingsSheet store={store} close={close} change={() => setSheet({ kind: 'pin' })} music={() => setSheet({ kind: 'music' })} pdf={() => setSheet({ kind: 'export' })} lock={() => { close(); hot.state.sheet = null; lock(); }} />}
    {sheet?.kind === 'music' && <MusicSheet store={store} close={close} />}
    {sheet?.kind === 'export' && <ExportScreen store={store} now={now} close={close} />}
    {sheet?.kind === 'pin' && <PinSheet store={store} close={close} />}
  </div>;
}
