import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { config, istDemo } from '../config';
import { QK_DATEN, useRepo } from '../data/store';
import { Kopf, Knopf } from '../ui/komponenten';

/** Legt die SharePoint-Listen an bzw. ergänzt fehlende Spalten. */
export function EinrichtungView({ zurueck }: { zurueck?: () => void }) {
  const repo = useRepo();
  const qc = useQueryClient();
  const status = useQuery({ queryKey: ['einrichtung'], queryFn: () => repo.einrichtungStatus(), retry: false });
  const [log, setLog] = useState<string[]>([]);
  const [laeuft, setLaeuft] = useState(false);
  const allesDa = status.data?.every((s) => s.vorhanden && s.fehlendeSpalten.length === 0);

  const los = async () => {
    setLaeuft(true);
    setLog([]);
    try {
      await repo.einrichten((z) => setLog((l) => [...l, z]));
      await status.refetch();
      await qc.invalidateQueries({ queryKey: QK_DATEN });
      await qc.invalidateQueries({ queryKey: ['rolle'] });
    } catch (e) {
      setLog((l) => [...l, `✗ Fehler: ${e instanceof Error ? e.message : String(e)}`, 'Hinweis: Zum Anlegen von Listen brauchst du auf der Site mindestens Bearbeitungsrechte (besser: Besitzer).']);
    } finally {
      setLaeuft(false);
    }
  };

  return (
    <div>
      <Kopf
        titel="Einrichtung"
        rechts={
          zurueck && (
            <button onClick={zurueck} className="min-h-10 rounded-lg px-3 text-sm font-semibold text-brand dark:text-orange-400">
              Zurück
            </button>
          )
        }
      />
      <div className="space-y-3 p-3">
        <section className="rounded-2xl bg-white dark:bg-slate-800 p-4 shadow-sm">
          <h2 className="mb-1 font-bold">SharePoint-Site</h2>
          <p className="text-sm break-all text-slate-600 dark:text-slate-300">{istDemo ? 'Demo-Modus (Daten nur in diesem Browser)' : config.siteUrl}</p>
        </section>
        <section className="rounded-2xl bg-white dark:bg-slate-800 p-4 shadow-sm">
          <h2 className="mb-2 font-bold">Listen</h2>
          {status.isLoading && <p className="text-sm text-slate-500 dark:text-slate-400">Prüfe …</p>}
          {status.error && <p className="text-sm text-red-700 dark:text-red-400">Site nicht erreichbar: {(status.error as Error).message}</p>}
          <ul className="space-y-2">
            {status.data?.map((s) => (
              <li key={s.key} className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium">{s.name}</span>
                {!s.vorhanden ? (
                  <span className="text-amber-700 dark:text-amber-400">fehlt</span>
                ) : s.fehlendeSpalten.length ? (
                  <span className="text-amber-700 dark:text-amber-400">Spalten fehlen: {s.fehlendeSpalten.join(', ')}</span>
                ) : (
                  <span className="text-green-700 dark:text-green-400">✓ ok</span>
                )}
              </li>
            ))}
          </ul>
          {!istDemo && (
            <Knopf klasse="mt-4 w-full" disabled={laeuft || status.isLoading || !!status.error} onClick={los}>
              {laeuft ? 'Richte ein …' : allesDa ? 'Erneut prüfen und reparieren' : 'Listen anlegen'}
            </Knopf>
          )}
        </section>
        {log.length > 0 && (
          <section className="rounded-2xl bg-slate-900 dark:bg-slate-700 p-4 font-mono text-xs text-slate-100">
            {log.map((z, i) => (
              <div key={i}>{z}</div>
            ))}
          </section>
        )}
        <section className="rounded-2xl bg-white dark:bg-slate-800 p-4 text-sm text-slate-600 dark:text-slate-300 shadow-sm">
          <h2 className="mb-1 font-bold text-slate-900 dark:text-slate-100">Berechtigungen</h2>
          <p>
            Wer in SharePoint die Liste <b>Einsaetze</b> bearbeiten darf, ist in der App Planer. Alle anderen sehen nur ihren Einsatz. Gib also der Gruppe „Planer“ auf der Site Bearbeitungsrechte
            und den übrigen Mitarbeitern Leserechte.
          </p>
        </section>
      </div>
    </div>
  );
}
