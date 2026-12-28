import { useCallback, useEffect, useMemo, useState } from 'react';
import { musicLink } from './lib/music';
import { COLORS, COLOR_IDS } from './lib/colors';
import type { Backend, Kind, Music, Note, Pin, Row, Session, Timer, Topic } from './types';

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const isDate = (r: Row) => /^\d{4}-\d\d-\d\d$/.test(str(r.date));
export const newId = () => crypto.randomUUID();

export type Toast = { msg: string; label?: string; fn?: () => void };

export function useStore(backend: Backend) {
  const [raw, setRaw] = useState<Record<Kind, Row[]>>({ topics: [], prayers: [], sessions: [], settings: [] });
  const [got, setGot] = useState<Partial<Record<Kind, boolean>>>({}), [problem, setProblem] = useState('');
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    const slow = setTimeout(() => setProblem('아직 기도를 불러오지 못했어요. 연결을 확인하는 중이에요.'), 10000);
    const off = backend.watch(
      (k, rows, fresh) => { setRaw(r => ({ ...r, [k]: rows })); if (fresh) setGot(g => (g[k] ? g : { ...g, [k]: true })); },
      m => { clearTimeout(slow); setGot({}); setProblem(m); });
    return () => { clearTimeout(slow); off(); };
  }, [backend]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.fn ? 8000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const topics = useMemo<Topic[]>(() => raw.topics.map(t => ({ id: t.id, name: str(t.name), color: COLORS[str(t.color)] ? str(t.color) : COLOR_IDS[0], order: num(t.order) })).sort((a, b) => a.order - b.order), [raw.topics]);
  const notes = useMemo<Note[]>(() => raw.prayers.filter(isDate).map(p => ({ id: p.id, topic: str(p.topic), text: str(p.text), date: str(p.date), at: num(p.at) })), [raw.prayers]);
  const sessions = useMemo<Session[]>(() => raw.sessions.filter(s => isDate(s) && num(s.sec) > 0).map(s => ({ id: s.id, topic: str(s.topic), date: str(s.date), start: num(s.start), sec: num(s.sec) })).sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start), [raw.sessions]);
  const t = raw.settings.find(s => s.id === 'timer'), p = raw.settings.find(s => s.id === 'pin'), m = raw.settings.find(s => s.id === 'music');
  const music = useMemo<Music | null>(() => { const url = musicLink(str(m?.url)); return url ? { url, auto: m?.auto !== false } : null; }, [m]);
  const timer = useMemo<Timer | null>(() => (t && num(t.start) ? { start: num(t.start), since: num(t.since), acc: num(t.acc), topic: str(t.topic) } : null), [t]);
  const pin = useMemo<Pin | null>(() => (p && str(p.hash) ? { salt: str(p.salt), hash: str(p.hash) } : null), [p]);

  /** Runs a save. On failure it says so on screen and gives false. */
  const save = useCallback(async (job: () => Promise<unknown>) => {
    try { await job(); return true; } catch (e) {
      const code = (e as { code?: string } | null)?.code;
      setToast({ msg: code === 'quota_exceeded' ? '저장 공간이 가득 찼어요.' : code === 'invalid_argument' ? '이 화면에서는 저장할 권한이 없어요.' : '저장하지 못했어요. 잠시 후 다시 해주세요.' });
      return false;
    }
  }, []);
  const ready = !!(got.topics && got.prayers && got.sessions && got.settings);
  return { backend, topics, notes, sessions, timer, pin, music, ready, problem: ready ? '' : problem, toast, setToast, save };
}
export type Store = ReturnType<typeof useStore>;
/** A row without its id, ready to be saved again. */
export const body = <T extends { id: string }>({ id: _, ...rest }: T) => rest;
