import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Gate } from '#backend';
import { App } from './App';
import { hot } from './hot';
import { Lock } from './components/Pin';
import './lib/install';
import './styles.css';
import type { Backend } from './types';
import { useStore } from './useStore';

function Root({ backend }: { backend: Backend }) {
  const store = useStore(backend), [open, setOpen] = useState(false);
  return open ? <App store={store} lock={() => setOpen(false)} /> : <Lock store={store} open={() => setOpen(true)} />;
}
const start = (saved?: unknown) => {
  hot.state = (saved ?? {}) as typeof hot.state;
  createRoot(document.getElementById('root')!).render(<Gate>{backend => <Root backend={backend} />}</Gate>);
};
const h = window.claude?.hot;
h?.snapshot?.(() => hot.state);
h?.ready ? h.ready(start) : start(h?.data);
