import type { ReactNode } from 'react';

export type Topic = { id: string; name: string; color: string; order: number };
/** A prayer note: one page per topic per day. */
export type Note = { id: string; topic: string; text: string; date: string; at: number };
export type Session = { id: string; topic: string; date: string; start: number; sec: number };
/** A running or paused stopwatch. `since` is 0 while paused; `acc` is the time already counted, in ms. */
export type Timer = { start: number; since: number; acc: number; topic: string };
/** A playlist to open for prayer time; `auto` opens it when the stopwatch starts. */
export type Music = { url: string; auto: boolean };
export type Pin = { salt: string; hash: string };

/** Notes are stored under 'prayers', the name they were first saved with. */
export type Kind = 'topics' | 'prayers' | 'sessions' | 'settings';
export type Row = { id: string } & Record<string, unknown>;
export type Data = Record<string, unknown>;

/** Where data lives. backend/claude.tsx and backend/supabase.tsx each provide one. */
export interface Backend {
  /** Calls `on` with every row of a kind now and after each change. `fresh` is false for an unconfirmed copy. */
  watch(on: (kind: Kind, rows: Row[], fresh: boolean) => void, fail: (message: string) => void): () => void;
  set(kind: Kind, id: string, data: Data): Promise<void>;
  update(kind: Kind, id: string, patch: Data): Promise<void>;
  remove(kind: Kind, id: string): Promise<void>;
  signOut?: () => void;
}
export type GateProps = { children: (backend: Backend) => ReactNode };
