/// <reference types="vite/client" />
import type { SheetState } from './App';

/** What was on screen, so a new version of the page can put it back. */
export const hot: { state: { page?: 'pray' | 'time'; tab?: string; view?: 'day' | 'all'; sel?: string | null; sheet?: SheetState | null } } = { state: {} };
