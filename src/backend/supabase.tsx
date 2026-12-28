import { createClient, type Session as Auth, type SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { bioForget } from '../lib/biometric';
import type { Backend, Data, GateProps, Kind, Row } from '../types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const client = url && key ? createClient(url, key) : null;
const KINDS: Kind[] = ['topics', 'prayers', 'sessions', 'settings'];
const PAGE = 1000; // Supabase returns at most this many rows at a time

function open(sb: SupabaseClient, uid: string): Backend {
  const rows: Record<Kind, Map<string, Row>> = { topics: new Map(), prayers: new Map(), sessions: new Map(), settings: new Map() };
  let emit: (k: Kind, fresh?: boolean) => void = () => {};
  // settings keeps its fields in one jsonb column; the other tables have real columns
  const read = (k: Kind, r: any): Row => { const { user_id: _, ...d } = r; return k === 'settings' ? { ...d.data, id: d.id } : d; };
  const write = (k: Kind, id: string, d: Data): Data => (k === 'settings' ? { user_id: uid, id, data: d } : { ...d, user_id: uid, id });

  /** Show the change at once, then undo it on screen if the server refuses. */
  async function change(k: Kind, id: string, next: Row | null, send: () => PromiseLike<{ error: unknown }>) {
    const was = rows[k].get(id);
    next ? rows[k].set(id, next) : rows[k].delete(id);
    emit(k);
    const { error } = await send();
    if (!error) return;
    was ? rows[k].set(id, was) : rows[k].delete(id);
    emit(k);
    throw error;
  }
  return {
    watch(on, fail) {
      let live = true;
      const loaded = new Set<Kind>();
      emit = (k, fresh) => { if (fresh) loaded.add(k); if (live) on(k, [...rows[k].values()], loaded.has(k)); };
      const load = async (k: Kind) => {
        const all = new Map<string, Row>();
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await sb.from(k).select('*').order('id').range(from, from + PAGE - 1);
          if (error) throw error;
          data.forEach(r => all.set(r.id, read(k, r)));
          if (data.length < PAGE) break;
        }
        rows[k] = all;
        emit(k, true);
      };
      const all = () => Promise.all(KINDS.map(load));
      all().catch(() => live && fail('기도를 불러오지 못했어요. 연결을 확인하고 다시 열어주세요.'));
      const channel = sb.channel('gido-' + uid);
      for (const k of KINDS)
        channel.on('postgres_changes', { event: '*', schema: 'public', table: k }, (p: any) => {
          if (p.eventType === 'DELETE') { if (p.old.user_id !== uid) return; rows[k].delete(p.old.id); }
          else rows[k].set(p.new.id, read(k, p.new));
          emit(k);
        });
      channel.subscribe();
      const back = () => { if (document.visibilityState === 'visible') all().catch(() => {}); };
      document.addEventListener('visibilitychange', back);
      return () => { live = false; document.removeEventListener('visibilitychange', back); sb.removeChannel(channel); };
    },
    set: (k, id, d) => change(k, id, { ...d, id }, () => sb.from(k).upsert(write(k, id, d))),
    update: (k, id, d) => {
      const next = { ...rows[k].get(id), ...d, id };
      const { id: _, ...data } = next;
      return change(k, id, next, () => (k === 'settings' ? sb.from(k).upsert(write(k, id, data)) : sb.from(k).update(d).eq('user_id', uid).eq('id', id)));
    },
    remove: (k, id) => change(k, id, null, () => sb.from(k).delete().eq('user_id', uid).eq('id', id)),
    signOut: () => { bioForget(); void sb.auth.signOut(); },
  };
}

function SignIn({ sb }: { sb: SupabaseClient }) {
  const [make, setMake] = useState(false), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), who = { email: String(f.get('email')), password: String(f.get('password')) };
    setBusy(true); setMsg('');
    const { data, error } = await (make ? sb.auth.signUp(who) : sb.auth.signInWithPassword(who));
    setBusy(false);
    if (error) setMsg(make ? '가입하지 못했어요. 이메일과 비밀번호(6자 이상)를 확인해주세요.' : '이메일이나 비밀번호가 맞지 않아요.');
    else if (!data.session) setMsg('확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해주세요.');
  };
  return <div className="lock"><form className="auth" onSubmit={submit}>
    <h1>기도</h1>
    <input id="email" name="email" type="email" required autoComplete="email" placeholder="이메일" aria-label="이메일" />
    <input id="password" name="password" type="password" required minLength={6} autoComplete={make ? 'new-password' : 'current-password'} placeholder="비밀번호" aria-label="비밀번호" />
    <button className="big" disabled={busy}>{make ? '가입하기' : '로그인'}</button>
    <button type="button" className="txt" onClick={() => { setMake(!make); setMsg(''); }}>{make ? '이미 계정이 있어요' : '처음이에요'}</button>
    <p role="status">{msg}</p>
  </form></div>;
}

export function Gate({ children }: GateProps) {
  const [auth, setAuth] = useState<Auth | null>();
  useEffect(() => client?.auth.onAuthStateChange((_, s) => setAuth(s)).data.subscription.unsubscribe, []);
  const uid = auth?.user.id;
  const backend = useMemo(() => (client && uid ? open(client, uid) : null), [uid]);
  if (!client) return <div className="lock"><h1>기도</h1><p className="sum">.env 파일에 Supabase 주소와 키를 넣어주세요. 방법은 README에 있어요.</p></div>;
  if (auth === undefined) return <div className="lock"><h1>기도</h1></div>;
  return backend ? <div key={uid}>{children(backend)}</div> : <SignIn sb={client} />;
}
