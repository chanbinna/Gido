import { useEffect, useRef } from 'react';
import { nice } from '../lib/dates';
import { musicName, musicTarget } from '../lib/music';
import type { Music, Note, Timer, Topic } from '../types';
import type { NoteRef } from './NoteEditor';
import { Dot, Elapsed, Icon, TopicChips } from './ui';

type Props = { timer: Timer; music: Music | null; now: string; topics: Topic[]; notes: Note[]; close: () => void; change: (t: Partial<Timer>) => void; toggle: () => void; finish: () => void; open: (r: NoteRef) => void };
/** The running stopwatch, with notes to pray through: one topic's recent pages, or the latest page of each. */
export function TimerScreen({ timer, music, now, topics, notes, close, change, toggle, finish, open }: Props) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => { d.current!.showModal(); }, []);
  const recent = [...notes].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at), topic = topics.find(t => t.id === timer.topic);
  const ns = topic ? recent.filter(n => n.topic === topic.id).slice(0, 30) : topics.flatMap(t => recent.find(n => n.topic === t.id) ?? []);
  return <dialog ref={d} className="full" aria-label="기도 시간" onCancel={e => { e.preventDefault(); close(); }}><div className="sw-in">
    <div className="tt"><button className="rnd" aria-label="접어두기" onClick={close}><Icon n="down" /></button>
      {music && <a id="music" className="pill" {...musicTarget(music.url)}><Icon n="note" s={18} />{musicName(music.url)}</a>}</div>
    <div className="clock" role="timer"><Elapsed timer={timer} /></div><p className="st">{timer.since ? '기도하는 중' : '잠시 멈춤'}</p>
    <TopicChips topics={topics} value={timer.topic} set={topic => change({ topic })} none="전체 기도" />
    <div className="pr">{topic && !ns.some(n => n.date === now) && <button className="card nc blank" onClick={() => open({ topic: topic.id, date: now })}><span className="tx">오늘 노트 적기</span></button>}
      {ns.map(n => <button key={n.id} className="card nc" onClick={() => open({ topic: n.topic, date: n.date, id: n.id })}>
        <span className="nn">{!topic && <><Dot color={topics.find(t => t.id === n.topic)?.color} />{topics.find(t => t.id === n.topic)?.name}</>}<small>{n.date === now ? '오늘' : nice(n.date)}</small></span><span className="tx">{n.text}</span></button>)}</div>
    <div className="ctl"><button onClick={toggle}>{timer.since ? '일시정지' : '계속하기'}</button><button className="act" onClick={finish}>마치기</button></div>
  </div></dialog>;
}
