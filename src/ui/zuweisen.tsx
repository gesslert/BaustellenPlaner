import { useCallback, useState, type ReactNode } from 'react';
import { ABWESENHEITEN, type Art, type Baustelle, type Einsatz, type RessourcenTyp } from '../model/types';
import { baustellenAm, einsatzAm, einsatzTitel, einsaetzeVon, konflikte, planeZuweisung, pruefeZuweisung, ressourcenName, type Zuweisung } from '../domain/plan';
import { tageZwischen, tagKurz, tagLang } from '../domain/datum';
import { anwenden, parallel } from '../data/repo';
import { useAktion, useDaten, useToast } from '../data/store';
import { ABWESENHEIT_STIL, EinsatzBadge, Feld, inputKlasse, Knopf, Sheet } from './komponenten';

/**
 * Zuweisen mit Konfliktprüfung. Liefert die Funktion `zuweisen` und das zugehörige
 * Bestätigungs-Sheet, das die aufrufende Ansicht rendern muss.
 */
export function useZuweisung() {
  const { daten } = useDaten();
  const { ausfuehren, laeuft } = useAktion();
  const toast = useToast();
  const [offen, setOffen] = useState<{ z: Zuweisung; k: Einsatz[]; fertig?: () => void } | null>(null);

  const durchfuehren = useCallback(
    async (z: Zuweisung, fertig?: () => void) => {
      const a = planeZuweisung(daten.einsaetze, z);
      if (a.neu.length === 0 && a.loeschen.length === 0) {
        fertig?.();
        return;
      }
      const name = ressourcenName(daten, z.typ, z.ressourceId);
      const was = z.art === 'Baustelle' ? (daten.baustellen.find((b) => b.id === z.baustelleId)?.name ?? 'Baustelle') : z.art;
      const ok = await ausfuehren((repo) => anwenden(repo, a, (e) => einsatzTitel(daten, e)), z.tage.length > 1 ? `${name}: ${was} an ${z.tage.length} Tagen` : `${name}: ${was}`);
      if (ok) fertig?.();
    },
    [daten, ausfuehren],
  );

  /** `bekannterTag`: Ein Eintrag an diesem Tag ist dem Nutzer schon sichtbar und wird ohne Rückfrage ersetzt. */
  const zuweisen = useCallback(
    (z: Zuweisung, opts: { bekannterTag?: string; fertig?: () => void } = {}) => {
      const fehler = pruefeZuweisung(z);
      if (fehler) {
        toast(fehler, 'fehler');
        return;
      }
      const k = konflikte(daten.einsaetze, z).filter((e) => e.tag !== opts.bekannterTag);
      if (k.length) setOffen({ z, k, fertig: opts.fertig });
      else void durchfuehren(z, opts.fertig);
    },
    [daten.einsaetze, durchfuehren, toast],
  );

  const dialog: ReactNode = (
    <Sheet offen={!!offen} onClose={() => setOffen(null)} titel="Schon verplant">
      {offen && (
        <>
          <p className="mb-3 text-slate-700 dark:text-slate-200">
            <b>{ressourcenName(daten, offen.z.typ, offen.z.ressourceId)}</b> ist an {offen.k.length === 1 ? 'diesem Tag' : `${offen.k.length} Tagen`} schon eingetragen:
          </p>
          <ul className="mb-4 space-y-2">
            {offen.k.slice(0, 12).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 px-3 py-2">
                <span className="text-sm font-medium">{tagKurz(e.tag)}</span>
                <EinsatzBadge art={e.art} baustelle={daten.baustellen.find((b) => b.id === e.baustelleId)} klein />
              </li>
            ))}
            {offen.k.length > 12 && <li className="text-sm text-slate-500 dark:text-slate-400">… und {offen.k.length - 12} weitere</li>}
          </ul>
          <div className="grid grid-cols-2 gap-2">
            <Knopf art="sekundaer" onClick={() => setOffen(null)}>
              Abbrechen
            </Knopf>
            <Knopf
              disabled={laeuft}
              onClick={async () => {
                const o = offen;
                setOffen(null);
                await durchfuehren(o.z, o.fertig);
              }}
            >
              Ersetzen
            </Knopf>
          </div>
        </>
      )}
    </Sheet>
  );

  return { zuweisen, dialog, laeuft };
}

/** Sheet: einer Person bzw. einem Gerät für einen Tag (oder mehrere) eine Baustelle oder Abwesenheit zuteilen */
export function ZuweisenSheet({ ziel, onClose }: { ziel: { typ: RessourcenTyp; ressourceId: string; tag: string } | null; onClose: () => void }) {
  return <Sheet offen={!!ziel} onClose={onClose} titel={ziel ? <ZuweisenTitel {...ziel} /> : ''}>{ziel && <ZuweisenInhalt key={`${ziel.typ}${ziel.ressourceId}${ziel.tag}`} {...ziel} onClose={onClose} />}</Sheet>;
}

function ZuweisenTitel({ typ, ressourceId, tag }: { typ: RessourcenTyp; ressourceId: string; tag: string }) {
  const { daten } = useDaten();
  return (
    <div>
      <div className="truncate">{ressourcenName(daten, typ, ressourceId)}</div>
      <div className="text-sm font-normal text-slate-500 dark:text-slate-400">{tagLang(tag)}</div>
    </div>
  );
}

function ZuweisenInhalt({ typ, ressourceId, tag, onClose }: { typ: RessourcenTyp; ressourceId: string; tag: string; onClose: () => void }) {
  const { daten } = useDaten();
  const { ausfuehren } = useAktion();
  const { zuweisen, dialog, laeuft } = useZuweisung();
  const aktuell = einsatzAm(daten.einsaetze, typ, ressourceId, tag);
  const [mehrere, setMehrere] = useState(false);
  const [bis, setBis] = useState(tag);
  const [mitSamstag, setMitSamstag] = useState(false);
  const [bemerkung, setBemerkung] = useState(aktuell?.bemerkung ?? '');

  const tage = mehrere ? tageZwischen(tag, bis, mitSamstag) : [tag];
  const auswahl = (art: Art, baustelleId = '') =>
    zuweisen({ typ, ressourceId, tage, art, baustelleId, bemerkung: bemerkung.trim() }, { bekannterTag: tag, fertig: onClose });

  const entfernen = async () => {
    const weg = einsaetzeVon(daten.einsaetze, typ, ressourceId, tage);
    if (!weg.length) return onClose();
    const ok = await ausfuehren((repo) => parallel(weg.map((e) => () => repo.loeschen('einsaetze', e))), tage.length > 1 ? `${weg.length} Einträge entfernt` : 'Eintrag entfernt');
    if (ok) onClose();
  };

  const baustellen = baustellenAm(daten.baustellen, tag);
  const gewaehlt = (art: Art, b?: Baustelle) => aktuell && aktuell.art === art && (art !== 'Baustelle' || aktuell.baustelleId === b?.id);

  return (
    <div className="space-y-4">
      {dialog}
      <div>
        <div className="mb-2 text-sm font-semibold text-slate-500 dark:text-slate-400">Baustelle</div>
        {baustellen.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">Keine aktive Baustelle an diesem Tag. Baustellen legst du unter „Mehr → Stammdaten“ an.</p>}
        <div className="grid grid-cols-1 gap-2">
          {baustellen.map((b) => (
            <button
              key={b.id}
              disabled={laeuft}
              onClick={() => auswahl('Baustelle', b.id)}
              className={`flex min-h-14 items-center gap-3 rounded-xl border-2 px-3 text-left active:bg-slate-50 dark:active:bg-slate-900/60 ${gewaehlt('Baustelle', b) ? 'border-slate-900 dark:border-slate-100' : 'border-slate-200 dark:border-slate-700'}`}
            >
              <span className="h-8 w-2 shrink-0 rounded-full" style={{ backgroundColor: b.farbe }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{b.name}</span>
                {b.adresse && <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{b.adresse}</span>}
              </span>
              {gewaehlt('Baustelle', b) && <span className="text-lg">✓</span>}
            </button>
          ))}
        </div>
      </div>

      {typ === 'Mitarbeiter' && (
        <div>
          <div className="mb-2 text-sm font-semibold text-slate-500 dark:text-slate-400">Abwesend</div>
          <div className="grid grid-cols-3 gap-2">
            {ABWESENHEITEN.map((a) => (
              <button
                key={a}
                disabled={laeuft}
                onClick={() => auswahl(a)}
                className={`flex min-h-16 flex-col items-center justify-center rounded-xl border-2 font-semibold text-white ${gewaehlt(a) ? 'border-slate-900 dark:border-slate-100' : 'border-transparent'}`}
                style={{ backgroundColor: ABWESENHEIT_STIL[a].farbe }}
              >
                <span className="text-xl" aria-hidden>
                  {ABWESENHEIT_STIL[a].icon}
                </span>
                {a}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3">
        <label className="flex min-h-10 items-center gap-3 font-medium">
          <input type="checkbox" className="h-5 w-5 accent-orange-600" checked={mehrere} onChange={(e) => setMehrere(e.target.checked)} />
          Für mehrere Tage
        </label>
        {mehrere && (
          <>
            <Feld label="Bis einschließlich">
              <input type="date" className={inputKlasse} min={tag} value={bis} onChange={(e) => setBis(e.target.value || tag)} />
            </Feld>
            <label className="flex min-h-10 items-center gap-3 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-orange-600" checked={mitSamstag} onChange={(e) => setMitSamstag(e.target.checked)} />
              Samstage einbeziehen (Sonntage nie)
            </label>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {tage.length} {tage.length === 1 ? 'Tag' : 'Tage'}
              {tage.length > 0 && ` · ${tagKurz(tage[0])} – ${tagKurz(tage[tage.length - 1])}`}
            </p>
          </>
        )}
        <Feld label="Bemerkung (optional)">
          <input className={inputKlasse} value={bemerkung} onChange={(e) => setBemerkung(e.target.value)} placeholder="z. B. Treffpunkt Bauhof 6:30" />
        </Feld>
      </div>

      {(aktuell || mehrere) && (
        <Knopf art="gefahr" klasse="w-full" disabled={laeuft} onClick={entfernen}>
          {mehrere ? 'Einträge in diesem Zeitraum entfernen' : 'Eintrag entfernen (frei)'}
        </Knopf>
      )}
    </div>
  );
}

/** Sheet: einer Baustelle Personal oder Geräte hinzufügen (Mehrfachauswahl, bleibt offen) */
export function HinzufuegenSheet({ ziel, onClose }: { ziel: { baustelle: Baustelle; typ: RessourcenTyp; tag: string } | null; onClose: () => void }) {
  const { daten } = useDaten();
  const { zuweisen, dialog, laeuft } = useZuweisung();
  const { ausfuehren } = useAktion();
  if (!ziel) return null;
  const { baustelle, typ, tag } = ziel;
  const liste = (typ === 'Mitarbeiter' ? daten.mitarbeiter : daten.geraete).filter((r) => r.aktiv);
  const eintraege = liste.map((r) => ({ r, e: einsatzAm(daten.einsaetze, typ, r.id, tag) }));
  const rang = (e?: Einsatz) => (!e ? 0 : e.art === 'Baustelle' && e.baustelleId === baustelle.id ? 3 : e.art === 'Baustelle' ? 1 : 2);
  eintraege.sort((a, b) => rang(a.e) - rang(b.e) || a.r.name.localeCompare(b.r.name, 'de'));

  return (
    <Sheet
      offen
      onClose={onClose}
      titel={
        <div>
          <div className="truncate">{typ === 'Mitarbeiter' ? 'Personal' : 'Geräte'} hinzufügen</div>
          <div className="truncate text-sm font-normal text-slate-500 dark:text-slate-400">
            {baustelle.name} · {tagLang(tag)}
          </div>
        </div>
      }
      fuss={
        <Knopf klasse="w-full" onClick={onClose}>
          Fertig
        </Knopf>
      }
    >
      {dialog}
      <ul className="divide-y divide-slate-100 dark:divide-slate-700">
        {eintraege.map(({ r, e }) => {
          const hier = e?.art === 'Baustelle' && e.baustelleId === baustelle.id;
          const abwesend = e && e.art !== 'Baustelle';
          return (
            <li key={r.id}>
              <button
                disabled={laeuft}
                className={`flex min-h-14 w-full items-center gap-3 py-2 text-left active:bg-slate-50 dark:active:bg-slate-900/60 ${abwesend ? 'opacity-50' : ''}`}
                onClick={() => {
                  if (hier) {
                    void ausfuehren((repo) => repo.loeschen('einsaetze', e!), `${r.name} entfernt`);
                  } else {
                    zuweisen({ typ, ressourceId: r.id, tage: [tag], art: 'Baustelle', baustelleId: baustelle.id, bemerkung: '' });
                  }
                }}
              >
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 ${hier ? 'border-brand bg-brand text-white' : 'border-slate-300 dark:border-slate-600'}`}>{hier ? '✓' : ''}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{r.name}</span>
                {e && !hier && <EinsatzBadge art={e.art} baustelle={daten.baustellen.find((b) => b.id === e.baustelleId)} klein />}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
