import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { istDemo } from '../config';
import { abmelden } from '../auth/msal';
import { DemoRepo } from '../data/demoRepo';
import { QK_DATEN, useBenutzer, useDaten, useRepo, useRolle, useToast } from '../data/store';
import { Kopf } from '../ui/komponenten';
import { useThema, type Thema } from '../ui/thema';

export function MehrView() {
  const benutzer = useBenutzer();
  const rolle = useRolle();
  const repo = useRepo();
  const qc = useQueryClient();
  const toast = useToast();
  const nav = useNavigate();
  const { dataUpdatedAt, isFetching } = useDaten();
  const [thema, setThema] = useThema();

  const eintrag = (label: string, onClick: () => void, unter?: string, gefahr?: boolean) => (
    <li>
      <button onClick={onClick} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-left active:bg-slate-50 dark:active:bg-slate-900/60">
        <span>
          <span className={`block font-semibold ${gefahr ? 'text-red-700 dark:text-red-400' : ''}`}>{label}</span>
          {unter && <span className="block text-xs text-slate-500 dark:text-slate-400">{unter}</span>}
        </span>
        <span className="text-slate-300 dark:text-slate-600">›</span>
      </button>
    </li>
  );

  return (
    <div>
      <Kopf titel="Mehr" />
      <div className="space-y-3 p-3">
        <section className="rounded-2xl bg-white dark:bg-slate-800 p-4 shadow-sm">
          <div className="font-bold">{benutzer?.name ?? '…'}</div>
          <div className="text-sm text-slate-500 dark:text-slate-400">{benutzer?.email}</div>
          <div className="mt-2 inline-block rounded-full bg-slate-100 dark:bg-slate-900 px-3 py-1 text-xs font-semibold">{rolle === 'planer' ? 'Planer' : rolle === 'leser' ? 'Leser' : '…'}</div>
          {istDemo && <div className="mt-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">Demo-Modus: Die Daten liegen nur in diesem Browser.</div>}
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-800">
          <div className="mb-2 font-semibold">Darstellung</div>
          <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-900" role="radiogroup" aria-label="Darstellung">
            {([
              ['system', 'Automatisch'],
              ['hell', '☀️ Hell'],
              ['dunkel', '🌙 Dunkel'],
            ] as [Thema, string][]).map(([w, label]) => (
              <button
                key={w}
                role="radio"
                aria-checked={thema === w}
                onClick={() => setThema(w)}
                className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${thema === w ? 'bg-white text-slate-900 shadow dark:bg-slate-700 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {thema === 'system' && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Folgt der Einstellung des Geräts.</p>}
        </section>

        <ul className="divide-y divide-slate-100 dark:divide-slate-700 overflow-hidden rounded-2xl bg-white dark:bg-slate-800 shadow-sm">
          {rolle === 'planer' && eintrag('Stammdaten', () => nav('/stammdaten'), 'Personal, Geräte, Baustellen')}
          {eintrag('Einrichtung', () => nav('/einrichtung'), 'SharePoint-Listen prüfen und anlegen')}
          {eintrag(
            isFetching ? 'Synchronisiere …' : 'Jetzt synchronisieren',
            async () => {
              try {
                qc.setQueryData(QK_DATEN, await repo.laden(true));
                toast('Daten neu geladen');
              } catch (e) {
                toast(`Laden fehlgeschlagen: ${(e as Error).message}`, 'fehler');
              }
            },
            dataUpdatedAt ? `Zuletzt: ${new Date(dataUpdatedAt).toLocaleString('de-DE')}` : undefined,
          )}
        </ul>

        {istDemo && (
          <ul className="divide-y divide-slate-100 dark:divide-slate-700 overflow-hidden rounded-2xl bg-white dark:bg-slate-800 shadow-sm">
            {eintrag(`Rolle wechseln (jetzt: ${rolle === 'planer' ? 'Planer' : 'Leser'})`, () => {
              DemoRepo.rolleSetzen(rolle === 'planer' ? 'leser' : 'planer');
              void qc.invalidateQueries({ queryKey: ['rolle'] });
            })}
            {eintrag(
              'Demo-Daten zurücksetzen',
              () => {
                if (!confirm('Alle Demo-Daten in diesem Browser zurücksetzen?')) return;
                DemoRepo.zuruecksetzen();
                location.reload();
              },
              undefined,
              true,
            )}
          </ul>
        )}

        {!istDemo && (
          <ul className="overflow-hidden rounded-2xl bg-white dark:bg-slate-800 shadow-sm">
            {eintrag('Abmelden', () => {
              qc.clear();
              void abmelden();
            }, undefined, true)}
          </ul>
        )}
        <p className="px-2 text-center text-xs text-slate-400 dark:text-slate-500">BaustellenPlaner · Version {__APP_VERSION__}</p>
      </div>
    </div>
  );
}
