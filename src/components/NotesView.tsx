import { useEffect, useMemo, useState } from 'react';
import { COLOR_IDS } from '../lib/colors';
import { dur, nice, parse } from '../lib/dates';
import type { Note, Topic } from '../types';
import { newId, type Store } from '../useStore';
import { Calendar } from './Calendar';
import type { NoteRef } from './NoteEditor';
import { Dot, Icon, Seg } from './ui';

/** One page: the note, or a blank one waiting to be written. */
function Card({ note, title, topic, open }: { note?: Note; title?: string; topic?: Topic; open: () => void }) {
  return <button className={'card nc' + (note ? '' : ' blank')} onClick={open}>{title && <span className="nn"><Dot color={topic?.color} />{title}</span>}
    {note ? <span className="tx">{note.text}</span> : <span className="tx">노트 적기</span>}</button>;
}

type Props = {
  store: Store; now: string; tab: string; setTab: (id: string) => void; view: 'day' | 'all'; setView: (v: 'day' | 'all') => void; sel: string | null; setSel: (d: string | null) => void;
  open: (r: NoteRef) => void; newTopic: () => void; editTopic: (t: Topic) => void;
};
export function NotesView({ store, now, tab, setTab, view, setView, sel, setSel, open, newTopic, editTopic }: Props) {
  const { topics, notes, sessions, backend, save } = store;
  const day = sel ?? now, start = parse(day);
  const [ym, setYm] = useState<[number, number]>([start.getFullYear(), start.getMonth()]);
  const [q, setQ] = useState(''), [shown, setShown] = useState(100);
  useEffect(() => { setQ(''); setShown(100); }, [tab]);
  const topicOf = (id: string) => topics.find(t => t.id === id), topic = topicOf(tab), active = topic ? tab : '';
  const mine = useMemo(() => (active ? notes.filter(n => n.topic === active) : notes), [notes, active]);
  const goTab = (id: string) => { setTab(id); setView(id ? 'all' : 'day'); };
  const pick = (s: string | null) => { if (!s) { const d = parse(now); setYm([d.getFullYear(), d.getMonth()]); } setSel(!s || s === now ? null : s); setView('day'); };
  const starter = () => save(() => Promise.all(['가족', '순', '다락방', '찬양팀'].map((name, i) => backend.set('topics', newId(), { name, color: COLOR_IDS[i + 1], order: i + 1 }))));
  const show = (n: Note, title?: string) => <Card key={n.id} note={n} title={title} topic={topicOf(n.topic)} open={() => open({ topic: n.topic, date: n.date, id: n.id })} />;
  const nameOf = (n: Note) => topicOf(n.topic)?.name ?? '탭 없음';

  /* a day: every topic has its page, written or blank */
  const today = mine.filter(n => n.date === day);
  const pages = (active ? [topic!] : topics).flatMap(t => {
    const x = today.filter(n => n.topic === t.id), title = active ? undefined : t.name;
    return x.length ? x.map(n => show(n, title)) : [<Card key={t.id} title={title} topic={t} open={() => open({ topic: t.id, date: day })} />];
  }).concat(today.filter(n => !topicOf(n.topic)).map(n => show(n, '탭 없음')));

  /* everything, newest day first */
  const s = q.trim().toLowerCase(), rank = (n: Note) => topics.findIndex(t => t.id === n.topic);
  const found = mine.filter(n => !s || n.text.toLowerCase().includes(s)).sort((a, b) => b.date.localeCompare(a.date) || rank(a) - rank(b) || a.at - b.at);
  const days: { date: string; ns: Note[] }[] = [];
  for (const n of found.slice(0, shown)) { if (days.at(-1)?.date !== n.date) days.push({ date: n.date, ns: [] }); days.at(-1)!.ns.push(n); }
  const prayed = view === 'day' ? sessions.reduce((n, x) => (x.date === day && (!active || x.topic === active) ? n + x.sec : n), 0) : 0;

  return <>
    <nav className="chips" aria-label="노트 탭">
      <button className="chip" aria-pressed={!active} onClick={() => goTab('')}>전체{notes.length > 0 && <small>{notes.length}</small>}</button>
      {topics.map(t => { const n = notes.filter(x => x.topic === t.id).length; return <button key={t.id} className="chip" aria-pressed={t.id === active} onClick={e => { goTab(t.id); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }}><Dot color={t.color} />{t.name}{n > 0 && <small>{n}</small>}</button>; })}
      <button className="chip add" aria-label="탭 추가" onClick={newTopic}><Icon n="plus" s={20} /></button>
    </nav>
    <div className="cols">
      <Calendar notes={mine} topics={topics} ym={ym} setYm={setYm} now={now} picked={view === 'day' ? day : ''} pick={pick} />
      <section className="list">
        <div className="lh"><h2>{view === 'day' ? nice(day) : topic?.name ?? '모든 노트'}</h2>
          {topic && <button className="txt" onClick={() => editTopic(topic)}>편집</button>}
          <Seg label="보기" value={view} set={setView} items={[['day', '하루'], ['all', '모아보기']]} /></div>
        {prayed > 0 && <p className="sum" style={{ padding: '0 8px 8px' }}>기도한 시간 {dur(prayed)}</p>}
        {!topics.length && !notes.length ? <div className="card empty"><p>누구를, 무엇을 위해 기도할지<br />탭부터 만들어보세요.</p><button className="big" onClick={starter}>가족, 순, 다락방, 찬양팀으로 시작</button><br /><button className="txt" onClick={newTopic}>직접 만들기</button></div>
          : view === 'day' ? <div className="pages">{pages}</div>
          : <><input id="q" className="find" type="search" placeholder="노트 검색" aria-label="노트 검색" value={q} onChange={e => { setQ(e.target.value); setShown(100); }} />
            {active && !s && !mine.some(n => n.date === now) && <><h3 className="gh">오늘</h3><Card open={() => open({ topic: active, date: now })} /></>}
            {days.map(d => <div key={d.date}><h3 className="gh">{nice(d.date)}</h3><div className="pages">{d.ns.map(n => show(n, active ? undefined : nameOf(n)))}</div></div>)}
            {!found.length && (s || !active) && <div className="card empty">{s ? '찾는 노트가 없어요' : '아직 쌓인 노트가 없어요'}</div>}
            {found.length > shown && <button className="txt" onClick={() => setShown(shown + 100)}>이전 노트 더 보기</button>}</>}
      </section>
    </div></>;
}
