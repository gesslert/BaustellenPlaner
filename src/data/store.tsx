import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Benutzer, Rolle, Snapshot } from '../model/types';
import { LEER } from '../model/types';
import { HttpError } from '../graph/client';
import { EinrichtungFehlt, type Repo } from './repo';

const RepoContext = createContext<Repo | null>(null);

export function RepoProvider({ repo, children }: { repo: Repo; children: ReactNode }) {
  return <RepoContext.Provider value={repo}>{children}</RepoContext.Provider>;
}

export function useRepo(): Repo {
  const r = useContext(RepoContext);
  if (!r) throw new Error('RepoProvider fehlt');
  return r;
}

export const QK_DATEN = ['daten'];

export function useDaten() {
  const repo = useRepo();
  const q = useQuery<Snapshot>({
    queryKey: QK_DATEN,
    queryFn: () => repo.laden(),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: (n, e) => !(e instanceof EinrichtungFehlt) && !(e instanceof HttpError && e.status < 500 && e.status !== 429) && n < 2,
  });
  return { ...q, daten: q.data ?? LEER, einrichtungFehlt: q.error instanceof EinrichtungFehlt };
}

export function useRolleInfo(): { rolle: Rolle | undefined } {
  const repo = useRepo();
  const q = useQuery({ queryKey: ['rolle'], queryFn: () => repo.rolle(), staleTime: 60_000, refetchOnMount: 'always' });
  return { rolle: q.data };
}

export function useRolle(): Rolle | undefined {
  return useRolleInfo().rolle;
}

export function useBenutzer(): Benutzer | undefined {
  const repo = useRepo();
  const { data } = useQuery({ queryKey: ['benutzer'], queryFn: () => repo.benutzer(), staleTime: Infinity });
  return data;
}

/* ---------------- Hinweise (Toasts) ---------------- */

interface Toast {
  id: number;
  text: string;
  art: 'ok' | 'fehler';
}

const ToastContext = createContext<(text: string, art?: Toast['art']) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const zeige = useCallback((text: string, art: Toast['art'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, art }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), art === 'fehler' ? 6000 : 2500);
  }, []);
  return (
    <ToastContext.Provider value={zeige}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto max-w-md rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${t.art === 'fehler' ? 'bg-red-700' : 'bg-slate-900 dark:bg-slate-700'}`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/* ---------------- Schreibaktionen ---------------- */

/**
 * Führt eine Schreibaktion aus: prüft Online-Status, zeigt Fehler verständlich an und
 * übernimmt danach den neuen Stand in die Oberfläche.
 */
export function useAktion() {
  const repo = useRepo();
  const qc = useQueryClient();
  const toast = useToast();
  const [laeuft, setLaeuft] = useState(false);

  const ausfuehren = useCallback(
    async (fn: (repo: Repo) => Promise<unknown>, erfolg?: string): Promise<boolean> => {
      if (!navigator.onLine) {
        toast('Offline – Änderungen sind erst wieder mit Verbindung möglich.', 'fehler');
        return false;
      }
      setLaeuft(true);
      try {
        await fn(repo);
        qc.setQueryData(QK_DATEN, repo.stand());
        if (erfolg) toast(erfolg);
        return true;
      } catch (e) {
        if (e instanceof HttpError && e.status === 412) {
          toast('Jemand anderes hat das inzwischen geändert. Die Daten wurden neu geladen – bitte noch einmal prüfen.', 'fehler');
        } else if (e instanceof HttpError && e.status === 403) {
          toast('Keine Berechtigung für diese Änderung (SharePoint).', 'fehler');
        } else {
          toast(`Speichern fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`, 'fehler');
        }
        qc.setQueryData(QK_DATEN, repo.stand());
        void qc.invalidateQueries({ queryKey: QK_DATEN });
        return false;
      } finally {
        setLaeuft(false);
      }
    },
    [repo, qc, toast],
  );

  return useMemo(() => ({ ausfuehren, laeuft }), [ausfuehren, laeuft]);
}
