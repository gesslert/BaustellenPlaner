import { useEffect, useState } from 'react';
import { HashRouter, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { heute } from './domain/datum';
import { istDemo } from './config';
import { useDaten, useRolleInfo } from './data/store';
import { HeuteView } from './views/HeuteView';
import { PlanView } from './views/PlanView';
import { BaustellenView } from './views/BaustellenView';
import { MehrView } from './views/MehrView';
import { StammdatenView } from './views/StammdatenView';
import { EinrichtungView } from './views/EinrichtungView';
import { Knopf, Leer } from './ui/komponenten';

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const an = () => setOnline(true);
    const aus = () => setOnline(false);
    window.addEventListener('online', an);
    window.addEventListener('offline', aus);
    return () => {
      window.removeEventListener('online', an);
      window.removeEventListener('offline', aus);
    };
  }, []);
  return online;
}

function Navigation({ planer }: { planer: boolean }) {
  const punkte = [
    { zu: '/', label: 'Heute', icon: '☀️' },
    ...(planer ? [{ zu: '/plan', label: 'Plan', icon: '🗓️' }] : []),
    { zu: '/baustellen', label: 'Baustellen', icon: '🏗️' },
    { zu: '/mehr', label: 'Mehr', icon: '☰' },
  ];
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
      <div className="mx-auto flex max-w-xl">
        {punkte.map((p) => (
          <NavLink
            key={p.zu}
            to={p.zu}
            end={p.zu === '/'}
            className={({ isActive }) => `flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${isActive ? 'text-brand dark:text-orange-400' : 'text-slate-500 dark:text-slate-400'}`}
          >
            <span className="text-xl leading-none" aria-hidden>
              {p.icon}
            </span>
            {p.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function Hinweise() {
  const online = useOnline();
  const { error, einrichtungFehlt, refetch, isFetching } = useDaten();
  if (!online) return <div className="bg-slate-800 dark:bg-slate-700 px-4 py-2 text-center text-sm text-white">Offline – du siehst den zuletzt geladenen Stand. Ändern geht erst wieder mit Verbindung.</div>;
  if (error && !einrichtungFehlt)
    return (
      <div className="flex items-center justify-between gap-2 bg-red-50 dark:bg-red-950/50 px-4 py-2 text-sm text-red-800 dark:text-red-300">
        <span>Laden fehlgeschlagen: {(error as Error).message}</span>
        <button className="shrink-0 font-semibold underline" onClick={() => refetch()} disabled={isFetching}>
          Erneut
        </button>
      </div>
    );
  return null;
}

function Inhalt() {
  const { rolle } = useRolleInfo();
  const { einrichtungFehlt } = useDaten();
  const [tag, setTag] = useState(heute());
  const nav = useNavigate();
  const planer = rolle === 'planer';
  // Kein Umleiten: Die Rolle kann kurz aus dem Cache kommen; so gehen direkte Links nicht verloren.
  const nurPlaner = (el: React.ReactNode) => (planer ? el : rolle === undefined ? null : <Leer>Diese Seite ist nur für Planer.</Leer>);

  if (einrichtungFehlt) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="m-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50 p-4 text-sm text-amber-900 dark:text-amber-200">
          Die SharePoint-Listen für den BaustellenPlaner gibt es noch nicht. Jemand mit Bearbeitungsrechten auf der Site richtet sie hier einmalig ein.
        </div>
        <EinrichtungView />
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-full max-w-xl bg-slate-100 dark:bg-slate-900 pb-24">
      <Hinweise />
      <Routes>
        <Route path="/" element={<HeuteView />} />
        <Route path="/plan" element={nurPlaner(<PlanView tag={tag} setTag={setTag} />)} />
        <Route path="/baustellen" element={<BaustellenView tag={tag} setTag={setTag} />} />
        <Route path="/mehr" element={<MehrView />} />
        <Route path="/stammdaten" element={nurPlaner(<StammdatenView />)} />
        <Route path="/einrichtung" element={<EinrichtungView zurueck={() => nav('/mehr')} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Navigation planer={planer} />
    </div>
  );
}

export function App() {
  return (
    <HashRouter>
      <Inhalt />
    </HashRouter>
  );
}

export function Anmeldung({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 bg-slate-100 dark:bg-slate-900 p-6 text-center">
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" className="h-24 w-24 rounded-3xl shadow-lg" />
      <div>
        <h1 className="text-2xl font-bold">BaustellenPlaner</h1>
        <p className="mt-1 text-slate-600 dark:text-slate-300">Personal und Geräte für die Baustellen</p>
      </div>
      <Knopf klasse="w-full max-w-xs" onClick={onLogin}>
        Mit Microsoft-Konto anmelden
      </Knopf>
      {istDemo && <p className="text-sm text-slate-500 dark:text-slate-400">Demo-Modus</p>}
    </div>
  );
}
