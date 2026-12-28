import { useEffect, useMemo, useState } from 'react';
import { iso, nice, parse, short } from '../lib/dates';
import { PAGE, layout, type Page } from '../lib/letter';
import type { Fonts } from '../lib/pdf';
import { canShare, saveFile, shareFile } from '../lib/saveFile';
import type { Store } from '../useStore';
import { Dot, Icon, Seg, Sheet } from './ui';

type When = 'all' | 'month' | 'day' | 'range';
const SHOWN = 20;

function PageView({ items, label }: { items: Page; label: string }) {
  return <svg className="pg" viewBox={`0 0 ${PAGE.w} ${PAGE.h}`} role="img" aria-label={label}>{items.map((i, k) =>
    i.t === 'rect' ? <rect key={k} x={i.x} y={i.y} width={i.w} height={i.h} rx={i.r} fill={i.color} />
      : <text key={k} x={i.t === 'pic' ? i.x + i.w / 2 : i.x} y={i.y} fontSize={i.size} fontWeight={i.t === 'text' && i.bold ? 600 : 400} textAnchor={i.t === 'pic' ? 'middle' : 'start'} fill={i.color}>{i.s}</text>)}</svg>;
}

export function ExportScreen({ store, now, close }: { store: Store; now: string; close: () => void }) {
  const { topics, notes, sessions, setToast } = store;
  const [picked, setPicked] = useState<string[]>([]); // none = everything
  const [when, setWhen] = useState<When>('all'), [day, setDay] = useState(now), [a, setA] = useState(iso(new Date(parse(now).getFullYear(), parse(now).getMonth(), 1))), [b, setB] = useState(now);
  const [fonts, setFonts] = useState<Fonts | null>(null), [problem, setProblem] = useState(''), [busy, setBusy] = useState(false), [share] = useState(canShare);
  const load = () => { setProblem(''); import('../lib/pdf').then(m => m.loadFonts()).then(setFonts, () => setProblem('글꼴을 불러오지 못했어요. 인터넷 연결을 확인해주세요.')); };
  useEffect(load, []);

  const [from, to] = when === 'all' ? ['', '9999'] : when === 'month' ? [now.slice(0, 8) + '01', now.slice(0, 8) + '31'] : when === 'day' ? [day, day] : a <= b ? [a, b] : [b, a];
  const inside = (x: { date: string; topic: string }) => x.date >= from && x.date <= to && (!picked.length || picked.includes(x.topic));
  const chosen = useMemo(() => notes.filter(n => inside(n) && n.text.trim()), [notes, from, to, picked]);
  const pages = useMemo(() => {
    if (!fonts || !chosen.length) return [];
    const dates = chosen.map(n => n.date).sort(), first = dates[0], last = dates[dates.length - 1], d = parse(now);
    const span = (x: string, y: string) => (x === y ? `${x.slice(0, 4)}년 ${nice(x).replace(/^\d+년 /, '')}` : `${long(x)} ~ ${long(y)}`), long = (x: string) => `${x.slice(0, 4)}년 ${short(parse(x)).replace(/^\d+년 /, '')}`;
    const names = topics.filter(t => picked.includes(t.id)).map(t => t.name);
    return layout({ notes: chosen, sessions: sessions.filter(x => inside(x) && (when !== 'all' || (x.date >= first && x.date <= last))), topics, single: picked.length === 1,
      title: names.length === 1 ? `${names[0]} 기도 노트` : '기도 노트',
      when: (when === 'month' ? `${d.getFullYear()}년 ${d.getMonth() + 1}월` : when === 'all' ? span(first, last) : span(from, to)) + (names.length > 1 ? ` · ${names.join(', ')}` : ''),
    }, fonts.measure);
  }, [fonts, chosen, sessions, topics, when, picked, now]);

  const run = async (send: typeof saveFile, done: string) => {
    if (!fonts || busy) return;
    setBusy(true); setProblem('');
    try {
      const name = `기도 노트 ${from === to ? from : now}.pdf`, { makePdf } = await import('../lib/pdf');
      if (await send(name, await makePdf(pages, fonts, '기도 노트'))) { if (done) setToast({ msg: done }); setProblem(''); setBusy(false); return; }
    } catch { setProblem('PDF를 만들지 못했어요. 다시 해주세요.'); }
    setBusy(false);
  };
  const toggle = (id: string) => setPicked(p => { const n = p.includes(id) ? p.filter(x => x !== id) : [...p, id]; return n.length === topics.length ? [] : n; });
  const date = (id: string, label: string, v: string, set: (v: string) => void) => <label className="ln">{label}<input id={id} type="date" value={v} max={now} onChange={e => e.target.value && set(e.target.value)} /></label>;

  return <Sheet title="PDF로 내보내기" close={close} cls="export" left="left"><div className="ex">
    <section><div className="opts">
      <h3 className="gh">항목</h3>
      <div className="wrap" role="group" aria-label="항목"><button className="chip" aria-pressed={!picked.length} onClick={() => setPicked([])}>전체</button>
        {topics.map(t => <button key={t.id} className="chip" aria-pressed={picked.includes(t.id)} onClick={() => toggle(t.id)}><Dot color={t.color} />{t.name}</button>)}</div>
      <h3 className="gh">기간</h3>
      <Seg wide label="기간" value={when} set={setWhen} items={[['all', '전체'], ['month', '이번 달'], ['day', '하루'], ['range', '기간']]} />
      {when === 'day' && <div className="grp">{date('xday', '날짜', day, setDay)}</div>}
      {when === 'range' && <div className="grp">{date('xa', '시작', a, setA)}{date('xb', '끝', b, setB)}</div>}
      <div className="go2"><button id="xsave" className="big" disabled={!pages.length || busy} onClick={() => run(saveFile, '')}>{busy ? '만드는 중…' : 'PDF 저장'}</button>
        {share && <button className="big alt" disabled={!pages.length || busy} onClick={() => run(shareFile, '')}><Icon n="share" s={20} />공유</button>}</div>
      <p className="sum" role="status">{problem || (pages.length ? `노트 ${chosen.length}개 · ${pages.length}쪽` : '')}{problem && !fonts && <button className="txt" onClick={load}>다시 하기</button>}</p>
    </div></section>
    <section className="pgs" aria-label="미리보기">{!chosen.length ? <div className="card empty">고른 항목과 기간에 노트가 없어요</div>
      : !fonts ? !problem && <div className="card empty">미리보기를 준비하는 중…</div>
      : pages.slice(0, SHOWN).map((p, i) => <PageView key={i} items={p} label={`${i + 1}쪽 미리보기`} />)}
      {pages.length > SHOWN && <p className="sum">미리보기는 {SHOWN}쪽까지 보여요. PDF에는 {pages.length}쪽이 모두 들어가요.</p>}</section>
  </div></Sheet>;
}
