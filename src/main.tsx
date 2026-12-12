import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { del, get, set } from 'idb-keyval';
import './index.css';
import { istDemo } from './config';
import { App, Anmeldung } from './App';
import { RepoProvider, ToastProvider } from './data/store';
import type { Repo } from './data/repo';
import { DemoRepo } from './data/demoRepo';
import { GraphRepo } from './data/graphRepo';
import { anmelden, initAuth } from './auth/msal';
import { themaBeobachten } from './ui/thema';

themaBeobachten();

const root = createRoot(document.getElementById('root')!);

async function start() {
  let repo: Repo;
  if (istDemo) {
    repo = new DemoRepo();
  } else {
    const account = await initAuth();
    if (!account) {
      root.render(<Anmeldung onLogin={() => void anmelden()} />);
      return;
    }
    repo = new GraphRepo();
  }

  const queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: 7 * 24 * 60 * 60 * 1000, networkMode: 'offlineFirst' } },
  });
  // Letzter Stand bleibt im Gerät (IndexedDB) – so ist die App auch offline lesbar.
  const persister = createAsyncStoragePersister({
    storage: { getItem: (k) => get<string>(k).then((v) => v ?? null), setItem: (k, v) => set(k, v), removeItem: (k) => del(k) },
    key: istDemo ? 'bp-cache-demo' : 'bp-cache',
  });

  root.render(
    <StrictMode>
      <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 7 * 24 * 60 * 60 * 1000, buster: __APP_VERSION__ }}>
        <RepoProvider repo={repo}>
          <ToastProvider>
            <App />
          </ToastProvider>
        </RepoProvider>
      </PersistQueryClientProvider>
    </StrictMode>,
  );
}

start().catch((e) => {
  root.render(
    <div style={{ padding: 24, fontFamily: 'system-ui' }}>
      <h1>Start fehlgeschlagen</h1>
      <p>{e instanceof Error ? e.message : String(e)}</p>
      <button onClick={() => location.reload()}>Neu laden</button>
    </div>,
  );
});
