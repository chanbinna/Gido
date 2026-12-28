const WD = '일월화수목금토';
const pad = (n: number) => String(n).padStart(2, '0');
export const WEEKDAYS = [...WD];
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
/** A local date, never UTC. */
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const short = (d: Date) => (d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + '년 ') + `${d.getMonth() + 1}월 ${d.getDate()}일`;
export const nice = (s: string) => { const d = parse(s); return `${short(d)} ${WD[d.getDay()]}요일`; };

/** 1시간 20분 */
export function dur(sec: number) {
  sec = Math.round(sec);
  if (sec > 0 && sec < 60) return sec + '초';
  const m = Math.floor(sec / 60), h = Math.floor(m / 60);
  return h ? `${h}시간${m % 60 ? ` ${m % 60}분` : ''}` : m + '분';
}
/** 1:20:05 */
export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}
