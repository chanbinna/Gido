import { useEffect, useRef, useState } from 'react';
import { mem } from '../lib/mem';
import { nice } from '../lib/dates';
import type { Note } from '../types';
import { body, type Store } from '../useStore';
import { Dot, Icon, Sheet } from './ui';

/** Which page is open: one topic on one day. `id` is only for older notes that share a topic and day. */
export type NoteRef = { topic: string; date: string; id?: string };
const same = (a: NoteRef, b: NoteRef) => a.topic === b.topic && a.date === b.date;
export const findNote = (notes: Note[], r: NoteRef) => notes.find(n => (r.id ? n.id === r.id : same(n, r)));

/** Text typed but not yet saved, kept on this device in case the page closes first. */
type Unsaved = NoteRef & { text: string };
export const unsaved = (): Unsaved | null => { try { const u = JSON.parse(mem('unsaved') || 'null'); return u && typeof u.text === 'string' ? u : null; } catch { return null; } };

type Props = { store: Store; at: NoteRef; go: (r: NoteRef) => void; close: () => void };
export function NoteEditor({ store, at, go, close }: Props) {
  const { topics } = store;
  return <Sheet title={nice(at.date)} close={close} cls="note" left="down">
    <nav className="nt" aria-label="노트 고르기">{topics.map(t => <button key={t.id} className="chip" aria-pressed={t.id === at.topic} onClick={() => go({ topic: t.id, date: at.date })}>
      <Dot color={t.color} />{t.name}</button>)}</nav>
    <Page key={at.date + at.topic + (at.id ?? '')} store={store} at={at} close={close} />
  </Sheet>;
}

function Page({ store, at, close }: Omit<Props, 'go'>) {
  const { backend, save, setToast } = store;
  const [old] = useState(() => findNote(store.notes, at)), name = store.topics.find(t => t.id === at.topic)?.name ?? '노트';
  const [text, setText] = useState(() => { const u = unsaved(); return u && same(u, at) ? u.text : old?.text ?? ''; });
  const [state, setState] = useState<'' | 'saving' | 'saved' | 'failed'>('');
  // `saved` is what the store holds; `queue` keeps writes to this note one at a time
  const r = useRef({ text, saved: old?.text ?? '', exists: !!old, gone: false, queue: Promise.resolve(true) }).current;
  const id = old?.id ?? `${at.date}_${at.topic || 'none'}`;
  r.text = text;

  const flush = () => (r.queue = r.queue.then(async () => {
    const t = r.text;
    if (r.gone) return true;
    if (t === r.saved) { const u = unsaved(); if (u && same(u, at)) mem('unsaved', ''); return true; }
    setState('saving');
    const ok = await save(() => (!t.trim() ? (r.exists ? backend.remove('prayers', id) : Promise.resolve()) : r.exists ? backend.update('prayers', id, { text: t })
      : backend.set('prayers', id, { topic: at.topic, date: at.date, text: t, at: Date.now() })));
    if (ok) { r.saved = t; r.exists = !!t.trim(); if (r.text === t) mem('unsaved', ''); }
    setState(ok ? 'saved' : 'failed');
    return ok;
  }));
  useEffect(() => { if (text === r.saved) return; const t = setTimeout(flush, 700); return () => clearTimeout(t); }, [text]);
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') flush(); };
    const last = async () => { if (!await flush()) setToast({ msg: '노트를 저장하지 못했어요', label: '다시 저장', fn: last }); };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); last(); };
  }, []);
  const remove = async () => {
    await r.queue;
    const note: Note = { id, topic: at.topic, date: at.date, text: r.saved || r.text, at: old?.at ?? Date.now() };
    if (r.exists && !await save(() => backend.remove('prayers', id))) return;
    r.gone = true; mem('unsaved', ''); close();
    if (note.text.trim()) setToast({ msg: '노트를 지웠어요', label: '되돌리기', fn: () => save(() => backend.set('prayers', id, body(note))) });
  };
  return <><div className="nh"><h1>{name}</h1><span role="status">{{ '': '', saving: '저장 중…', saved: '저장됨', failed: '저장 안 됨' }[state]}</span>
    <button className="ic" aria-label="노트 삭제" disabled={!text.trim()} onClick={remove}><Icon n="trash" /></button></div>
    <textarea id="ntext" data-focus="" aria-label={`${name} 노트`} placeholder="기도 노트를 적어보세요" value={text}
      onChange={e => { setText(e.target.value); mem('unsaved', JSON.stringify({ topic: at.topic, date: at.date, text: e.target.value })); }} /></>;
}
