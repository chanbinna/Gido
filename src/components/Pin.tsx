import { useEffect, useRef, useState } from 'react';
import { bioAvailable, bioEnable, bioForget, bioOn, bioUnlock, isApp } from '../lib/biometric';
import { install, iosHint, useInstall } from '../lib/install';
import { musicName } from '../lib/music';
import { checkPin, makePin } from '../lib/pin';
import type { Store } from '../useStore';
import { Icon, Sheet } from './ui';

/** `submit` gives an error message, or nothing when the PIN was accepted. */
function PinPad({ title, hint = '', wait, finger, submit }: { title: string; hint?: string; wait?: boolean; finger?: () => void; submit: (pin: string) => Promise<string | void> }) {
  const [pin, setPin] = useState(''), [error, setError] = useState(''), busy = useRef(false);
  const press = (k: string) => { if (busy.current) return; setError(''); setPin(p => (k === 'del' ? p.slice(0, -1) : p.length < 4 ? p + k : p)); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    if (pin.length < 4 || wait || busy.current) return;
    busy.current = true;
    submit(pin).catch(() => '확인하지 못했어요. 다시 해주세요.').then(m => { busy.current = false; setPin(''); setError(m || ''); });
  }, [pin, wait]);
  return <div className="pin"><h2>{title}</h2>
    <div className={'dots' + (error ? ' bad' : '')} role="img" aria-label={`4자리 중 ${pin.length}자리 입력됨`}>{[0, 1, 2, 3].map(i => <i key={i} className={i < pin.length ? 'f' : ''} />)}</div>
    <p className={'msg' + (error ? ' e' : '')} role="status">{error || (wait && pin.length === 4 ? '불러오는 중…' : hint)}</p>
    <div className="keys">{[...'123456789'].map(k => <button key={k} onClick={() => press(k)}>{k}</button>)}
      {finger ? <button className="n" aria-label="지문이나 얼굴로 열기" onClick={finger}><Icon n="finger" s={34} /></button> : <span />}
      <button onClick={() => press('0')}>0</button><button className="n" aria-label="지우기" onClick={() => press('del')}><Icon n="back" s={28} /></button></div></div>;
}

export function Lock({ store, open }: { store: Store; open: () => void }) {
  const fresh = store.ready && !store.pin && !store.notes.length && !store.sessions.length;
  const [bio] = useState(bioOn), [msg, setMsg] = useState('');
  const finger = async () => { if (await bioUnlock()) open(); else setMsg('확인하지 못했어요. PIN으로 열어주세요'); };
  // the phone app asks right away; a website may only ask after a tap
  useEffect(() => { if (bio && store.ready) isApp().then(app => { if (app) finger(); }); }, [bio, store.ready]);
  return <main className="lock"><PinPad finger={bio && store.ready ? finger : undefined} title="PIN을 입력하세요" wait={!store.ready} hint={store.problem || msg || (fresh ? '처음 PIN은 0000이에요' : '')}
    submit={async p => { if (await checkPin(p, store.pin)) open(); else return 'PIN이 맞지 않아요'; }} />
    {store.backend.signOut && <button className="txt" onClick={store.backend.signOut}>로그아웃</button>}</main>;
}

export function PinSheet({ store, close }: { store: Store; close: () => void }) {
  const [step, setStep] = useState<'old' | 'new' | 'again'>('old'), next = useRef('');
  return <Sheet title="PIN 바꾸기" close={close}>
    {step === 'old' && <PinPad key="old" title="지금 PIN" submit={async p => { if (!await checkPin(p, store.pin)) return 'PIN이 맞지 않아요'; setStep('new'); }} />}
    {step === 'new' && <PinPad key="new" title="새 PIN" submit={async p => { next.current = p; setStep('again'); }} />}
    {step === 'again' && <PinPad key="again" title="새 PIN 한 번 더" submit={async p => {
      if (p !== next.current) return '두 PIN이 달라요. 다시 입력해주세요';
      const saved = await makePin(p);
      if (!await store.save(() => store.backend.set('settings', 'pin', saved))) return '저장하지 못했어요';
      store.setToast({ msg: 'PIN을 바꿨어요' }); close();
    }} />}
    {step === 'again' && <button className="txt" style={{ width: '100%' }} onClick={() => setStep('new')}>새 PIN 다시 정하기</button>}
  </Sheet>;
}

export function SettingsSheet({ store, close, change, music, pdf, lock }: { store: Store; close: () => void; pdf: () => void; music: () => void; change: () => void; lock: () => void }) {
  const installable = useInstall();
  const [can, setCan] = useState(false), [bio, setBio] = useState(bioOn), [note, setNote] = useState('');
  useEffect(() => { bioAvailable().then(setCan); }, []);
  const turn = async (on: boolean) => {
    setNote('');
    if (!on) { bioForget(); setBio(false); return; }
    const ok = await bioEnable(); setBio(ok); if (!ok) setNote('켜지 못했어요. 폰에 지문이나 얼굴이 등록되어 있는지 확인해주세요.');
  };
  return <Sheet title="설정" close={close}><div className="grp">
    <button className="ln" onClick={music}>기도 음악<span className="v">{store.music ? musicName(store.music.url) : '없음'}</span></button>
    <button className="ln" onClick={pdf}>PDF로 내보내기</button>
    <button className="ln" onClick={change}>PIN 바꾸기<span className="v">{store.pin ? '' : '지금은 0000'}</span></button>
    {(can || bio) && <label className="ln">지문이나 얼굴로 열기<input id="bio" className="sw" type="checkbox" role="switch" checked={bio} onChange={e => turn(e.target.checked)} /></label>}
    {installable && <button id="install" className="ln" onClick={install}>앱으로 설치</button>}
    <button className="ln" onClick={lock}>지금 잠그기</button>
    {store.backend.signOut && <button className="ln" onClick={store.backend.signOut}>로그아웃</button>}</div>{iosHint() && <p className="sum">Safari의 공유 버튼에서 ‘홈 화면에 추가’를 누르면 앱처럼 설치돼요.</p>}{note && <p className="sum" role="status">{note}</p>}</Sheet>;
}
