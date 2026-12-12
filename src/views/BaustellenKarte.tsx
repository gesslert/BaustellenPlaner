import type { Baustelle, Einsatz, RessourcenTyp, Snapshot } from '../model/types';
import { ressourcenName } from '../domain/plan';
import { mapsLink } from '../ui/komponenten';

/** Karte einer Baustelle mit dem eingeteilten Personal und den Geräten eines Tages */
export function BaustellenKarte({
  baustelle,
  daten,
  einsaetze,
  onRessource,
  onHinzufuegen,
  onTitel,
}: {
  baustelle: Baustelle;
  daten: Snapshot;
  einsaetze: Einsatz[]; // Einsätze dieses Tages auf dieser Baustelle
  onRessource?: (typ: RessourcenTyp, id: string) => void;
  onHinzufuegen?: (typ: RessourcenTyp) => void;
  onTitel?: () => void;
}) {
  const leute = einsaetze.filter((e) => e.typ === 'Mitarbeiter');
  const geraete = einsaetze.filter((e) => e.typ === 'Geraet');
  const chip = (e: Einsatz) => {
    const name = ressourcenName(daten, e.typ, e.ressourceId);
    const inhalt = (
      <>
        {e.typ === 'Geraet' && <span aria-hidden>🚜 </span>}
        {name}
        {e.bemerkung && <span className="text-slate-500 dark:text-slate-400"> · {e.bemerkung}</span>}
      </>
    );
    return onRessource ? (
      <button key={e.id} onClick={() => onRessource(e.typ, e.ressourceId)} className="min-h-10 rounded-full bg-slate-100 dark:bg-slate-900 px-3 text-sm font-medium active:bg-slate-200 dark:active:bg-slate-700">
        {inhalt}
      </button>
    ) : (
      <span key={e.id} className="inline-flex min-h-9 items-center rounded-full bg-slate-100 dark:bg-slate-900 px-3 text-sm font-medium">
        {inhalt}
      </span>
    );
  };
  return (
    <article className="overflow-hidden rounded-2xl bg-white dark:bg-slate-800 shadow-sm">
      <div className="flex items-stretch">
        <div className="w-2 shrink-0" style={{ backgroundColor: baustelle.farbe }} />
        <div className="min-w-0 flex-1 p-3">
          <div className="flex items-start justify-between gap-2">
            <button className="min-w-0 text-left" onClick={onTitel} disabled={!onTitel}>
              <h3 className="truncate font-bold">{baustelle.name}</h3>
              {baustelle.adresse && <p className="truncate text-xs text-slate-500 dark:text-slate-400">{baustelle.adresse}</p>}
            </button>
            {baustelle.adresse && (
              <a href={mapsLink(baustelle.adresse)} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-brand dark:text-orange-400 active:bg-orange-50 dark:active:bg-orange-950/40">
                Karte
              </a>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {leute.map(chip)}
            {geraete.map(chip)}
            {einsaetze.length === 0 && <span className="text-sm text-slate-400 dark:text-slate-500">Niemand eingeteilt</span>}
          </div>
          {onHinzufuegen && (
            <div className="mt-2 flex gap-2">
              <button onClick={() => onHinzufuegen('Mitarbeiter')} className="min-h-10 rounded-lg px-2 text-sm font-semibold text-brand dark:text-orange-400 active:bg-orange-50 dark:active:bg-orange-950/40">
                + Personal
              </button>
              <button onClick={() => onHinzufuegen('Geraet')} className="min-h-10 rounded-lg px-2 text-sm font-semibold text-brand dark:text-orange-400 active:bg-orange-50 dark:active:bg-orange-950/40">
                + Gerät
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
