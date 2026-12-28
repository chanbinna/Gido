import { useEffect, useState } from 'react';
import type { Backend, GateProps, Kind } from '../types';

/* Claude artifact storage. Everything sits under data/users/<id>/, which only that person can read. */
type Snap = { docs: { id: string; data(): Record<string, unknown> }[]; metadata: { fromCache: boolean } };
type Doc = { set(d: object): Promise<void>; update(d: object): Promise<void>; delete(): Promise<void> };
type Col = { doc(id: string): Doc; onSnapshot(next: (s: Snap) => void, err: () => void): () => void };
declare global {
  interface Window {
    claude?: {
      use?(name: string): Promise<any>;
      hot?: { data?: unknown; ready?(f: (d: unknown) => void): void; snapshot?(f: () => unknown): void };
    };
  }
}
const KINDS: Kind[] = ['topics', 'prayers', 'sessions', 'settings'];

async function connect(): Promise<Backend | null> {
  const use = async (n: string) => (window.claude?.use ? window.claude.use(n) : null);
  const [db, user] = await Promise.all([use('db'), use('user')]);
  const id = await user?.id();
  if (!db || !id) return null;
  const col = (k: Kind): Col => db.collection(`data/users/${id}/lists/${k}`);
  return {
    watch(on, fail) {
      const off = KINDS.map(k => col(k).onSnapshot(
        s => on(k, s.docs.map(d => ({ ...d.data(), id: d.id })), !s.metadata.fromCache),
        () => fail('기도를 불러오지 못했어요. 페이지를 새로 열어주세요.')));
      return () => off.forEach(f => f());
    },
    set: (k, i, d) => col(k).doc(i).set(d),
    update: (k, i, d) => col(k).doc(i).update(d),
    remove: (k, i) => col(k).doc(i).delete(),
  };
}

export function Gate({ children }: GateProps) {
  const [backend, setBackend] = useState<Backend | null>();
  useEffect(() => { connect().then(setBackend, () => setBackend(null)); }, []);
  if (backend) return children(backend);
  return <div className="lock"><h1>기도</h1><p className="sum">{backend === undefined ? '불러오는 중…' : '로그인한 상태로 열면 기도를 쌓을 수 있어요.'}</p></div>;
}
