import { useState } from 'react';
import { canAutoOpen, musicLink } from '../lib/music';
import type { Store } from '../useStore';
import { Sheet } from './ui';

export function MusicSheet({ store, close }: { store: Store; close: () => void }) {
  const { music, backend, save, setToast } = store;
  const [text, setText] = useState(music?.url ?? ''), [auto, setAuto] = useState(music?.auto ?? true), url = musicLink(text), empty = !text.trim();
  const ok = async () => {
    if (await save(() => (empty ? backend.remove('settings', 'music') : backend.set('settings', 'music', { url, auto })))) { close(); setToast({ msg: empty ? '기도 음악을 지웠어요' : '기도 음악을 저장했어요' }); }
  };
  return <Sheet title="기도 음악" close={close} dirty={text !== (music?.url ?? '')} canOk={!!url || (empty && !!music)} ok={ok}>
    <div className="grp"><input id="murl" className="name" type="url" inputMode="url" autoComplete="off" aria-label="플레이리스트 링크" placeholder="플레이리스트 링크 붙여넣기" value={text} onChange={e => setText(e.target.value)} />
      {canAutoOpen && <label className="ln">기도 시작하면 바로 열기<input id="mauto" className="sw" type="checkbox" role="switch" checked={auto} onChange={e => setAuto(e.target.checked)} /></label>}</div>
    <p className="sum" role="status">{!empty && !url ? '링크를 읽지 못했어요. https로 시작하는 링크를 넣어주세요.' : '스포티파이 플레이리스트에서 공유 > 링크 복사를 누른 뒤 여기에 붙여넣으세요.'}</p>
  </Sheet>;
}
