import { useMemo, useState } from 'react';
import type { Baustelle, Einsatz, RessourcenTyp } from '../model/types';
import { arbeitswoche, kw, montag, plusTage } from '../domain/datum';
import { baustellenAm, einsatzTitel, kopiereWoche } from '../domain/plan';
import { anwenden } from '../data/repo';
import { useAktion, useDaten } from '../data/store';
import { EinsatzBadge, Kopf, Knopf, Leer, Segment, Sheet, Tagesleiste, useWischTag } from '../ui/komponenten';
import { HinzufuegenSheet, ZuweisenSheet } from '../ui/zuweisen';
import { BaustellenKarte } from './BaustellenKarte';
import { PdfKnopf } from '../ui/PdfKnopf';

type Reiter = 'Mitarbeiter' | 'Geraet' | 'Baustellen';

export function PlanView({ tag, setTag }: { tag: string; setTag: (t: string) => void }) {
  const { daten } = useDaten();
  const [reiter, setReiter] = useState<Reiter>('Mitarbeiter');
  const [nurFrei, setNurFrei] = useState(false);
  const [ziel, setZiel] = useState<{ typ: RessourcenTyp; ressourceId: string; tag: string } | null>(null);
  const [hinzu, setHinzu] = useState<{ baustelle: Baustelle; typ: RessourcenTyp; tag: string } | null>(null);
  const [kopieren, setKopieren] = useState(false);
  const wisch = useWischTag(tag, setTag);

  const amTag = useMemo(() => daten.einsaetze.filter((e) => e.tag === tag), [daten.einsaetze, tag]);
  const einsatzVon = (typ: RessourcenTyp, id: string) => amTag.find((e) => e.typ === typ && e.ressourceId === id);
  const baustelle = (id: string) => daten.baustellen.find((b) => b.id === id);

  return (
    <div {...wisch} className="min-h-full">
      <Kopf
        titel="Plan"
        rechts={
          <>
            <PdfKnopf tag={tag} />
          <button className="min-h-10 rounded-lg px-3 text-sm font-semibold text-brand dark:text-orange-400 active:bg-orange-50 dark:active:bg-orange-950/40" onClick={() => setKopieren(true)}>
            Woche kopieren
          </button>
          </>
        }
        unter={
          <>
            <Tagesleiste tag={tag} setTag={setTag} />
            <Segment<Reiter>
              wert={reiter}
              onChange={setReiter}
              optionen={[
                { wert: 'Mitarbeiter', label: 'Personal' },
                { wert: 'Geraet', label: 'Geräte' },
                { wert: 'Baustellen', label: 'Baustellen' },
              ]}
            />
          </>
        }
      />

      {reiter !== 'Baustellen' ? (
        <RessourcenListe
          typ={reiter}
          nurFrei={nurFrei}
          setNurFrei={setNurFrei}
          einsatzVon={einsatzVon}
          baustelle={baustelle}
          onWahl={(id) => setZiel({ typ: reiter, ressourceId: id, tag })}
        />
      ) : (
        <div className="space-y-3 p-3">
          {baustellenAm(daten.baustellen, tag).map((b) => (
            <BaustellenKarte
              key={b.id}
              baustelle={b}
              daten={daten}
              einsaetze={amTag.filter((e) => e.art === 'Baustelle' && e.baustelleId === b.id)}
              onRessource={(typ, id) => setZiel({ typ, ressourceId: id, tag })}
              onHinzufuegen={(typ) => setHinzu({ baustelle: b, typ, tag })}
            />
          ))}
          {baustellenAm(daten.baustellen, tag).length === 0 && <Leer>Keine aktiven Baustellen an diesem Tag.</Leer>}
          <FreiUebersicht amTag={amTag} onWahl={(id) => setZiel({ typ: 'Mitarbeiter', ressourceId: id, tag })} />
        </div>
      )}

      <ZuweisenSheet ziel={ziel} onClose={() => setZiel(null)} />
      <HinzufuegenSheet ziel={hinzu} onClose={() => setHinzu(null)} />
      <WocheKopierenSheet offen={kopieren} onClose={() => setKopieren(false)} tag={tag} />
    </div>
  );
}

function RessourcenListe({
  typ,
  nurFrei,
  setNurFrei,
  einsatzVon,
  baustelle,
  onWahl,
}: {
  typ: RessourcenTyp;
  nurFrei: boolean;
  setNurFrei: (b: boolean) => void;
  einsatzVon: (typ: RessourcenTyp, id: string) => Einsatz | undefined;
  baustelle: (id: string) => Baustelle | undefined;
  onWahl: (id: string) => void;
}) {
  const { daten } = useDaten();
  const alle =
    typ === 'Mitarbeiter'
      ? daten.mitarbeiter.filter((m) => m.aktiv).map((m) => ({ id: m.id, name: m.name, gruppe: m.kolonne || 'Ohne Kolonne', info: m.qualifikation }))
      : daten.geraete.filter((g) => g.aktiv).map((g) => ({ id: g.id, name: g.name, gruppe: g.typ || 'Sonstige', info: g.kennzeichen }));
  const frei = alle.filter((r) => !einsatzVon(typ, r.id));
  const sichtbar = nurFrei ? frei : alle;
  const gruppen = new Map<string, typeof alle>();
  for (const r of [...sichtbar].sort((a, b) => a.gruppe.localeCompare(b.gruppe, 'de') || a.name.localeCompare(b.name, 'de'))) {
    gruppen.set(r.gruppe, [...(gruppen.get(r.gruppe) ?? []), r]);
  }

  return (
    <div className="pb-4">
      <div className="flex items-center justify-between px-4 py-2">
        <span className="text-sm text-slate-600 dark:text-slate-300">
          {frei.length} von {alle.length} frei
        </span>
        <button
          onClick={() => setNurFrei(!nurFrei)}
          className={`min-h-9 rounded-full px-3 text-sm font-semibold ${nurFrei ? 'bg-slate-900 dark:bg-slate-700 text-white' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 shadow-sm'}`}
        >
          Nur freie
        </button>
      </div>
      {alle.length === 0 && <Leer>Noch keine {typ === 'Mitarbeiter' ? 'Mitarbeiter' : 'Geräte'} angelegt. Das geht unter „Mehr → Stammdaten“.</Leer>}
      {[...gruppen.entries()].map(([gruppe, rs]) => (
        <section key={gruppe} className="mb-2">
          <h2 className="px-4 pt-2 pb-1 text-xs font-bold tracking-wide text-slate-500 dark:text-slate-400 uppercase">{gruppe}</h2>
          <ul className="mx-3 divide-y divide-slate-100 dark:divide-slate-700 overflow-hidden rounded-2xl bg-white dark:bg-slate-800 shadow-sm">
            {rs.map((r) => {
              const e = einsatzVon(typ, r.id);
              return (
                <li key={r.id}>
                  <button onClick={() => onWahl(r.id)} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left active:bg-slate-50 dark:active:bg-slate-900/60">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{r.name}</span>
                      {r.info && <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{r.info}</span>}
                    </span>
                    <span className="max-w-[55%] shrink-0">
                      {e ? <EinsatzBadge art={e.art} baustelle={baustelle(e.baustelleId)} /> : <span className="rounded-full border border-dashed border-slate-300 dark:border-slate-600 px-3 py-1 text-sm text-slate-400 dark:text-slate-500">frei</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function FreiUebersicht({ amTag, onWahl }: { amTag: Einsatz[]; onWahl: (id: string) => void }) {
  const { daten } = useDaten();
  const frei = daten.mitarbeiter.filter((m) => m.aktiv && !amTag.some((e) => e.typ === 'Mitarbeiter' && e.ressourceId === m.id));
  const abwesend = amTag.filter((e) => e.typ === 'Mitarbeiter' && e.art !== 'Baustelle');
  if (!frei.length && !abwesend.length) return null;
  return (
    <section className="rounded-2xl bg-white dark:bg-slate-800 p-3 shadow-sm">
      {frei.length > 0 && (
        <>
          <h3 className="mb-2 text-sm font-bold text-slate-600 dark:text-slate-300">Noch nicht eingeteilt ({frei.length})</h3>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {frei.map((m) => (
              <button key={m.id} onClick={() => onWahl(m.id)} className="min-h-10 rounded-full border border-dashed border-slate-300 dark:border-slate-600 px-3 text-sm font-medium active:bg-slate-50 dark:active:bg-slate-900/60">
                {m.name}
              </button>
            ))}
          </div>
        </>
      )}
      {abwesend.length > 0 && (
        <>
          <h3 className="mb-2 text-sm font-bold text-slate-600 dark:text-slate-300">Abwesend ({abwesend.length})</h3>
          <div className="flex flex-wrap gap-1.5">
            {abwesend.map((e) => (
              <button key={e.id} onClick={() => onWahl(e.ressourceId)} className="flex min-h-10 items-center gap-2 rounded-full bg-slate-50 dark:bg-slate-900/60 pr-1 pl-3 text-sm font-medium">
                {daten.mitarbeiter.find((m) => m.id === e.ressourceId)?.name}
                <EinsatzBadge art={e.art} klein />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function WocheKopierenSheet({ offen, onClose, tag }: { offen: boolean; onClose: () => void; tag: string }) {
  const { daten } = useDaten();
  const { ausfuehren, laeuft } = useAktion();
  const ziel = montag(tag);
  const quelle = plusTage(ziel, -7);
  const aktiv = (e: Einsatz) => {
    const r = e.typ === 'Mitarbeiter' ? daten.mitarbeiter.find((m) => m.id === e.ressourceId) : daten.geraete.find((g) => g.id === e.ressourceId);
    const b = daten.baustellen.find((x) => x.id === e.baustelleId);
    return Boolean(r?.aktiv && b && b.status !== 'Abgeschlossen');
  };
  const a = offen ? kopiereWoche(daten.einsaetze, quelle, ziel, aktiv) : { neu: [], loeschen: [] };
  const woche = arbeitswoche(ziel);
  return (
    <Sheet offen={offen} onClose={onClose} titel="Woche kopieren">
      <p className="mb-3 text-slate-700 dark:text-slate-200">
        Alle Baustellen-Einsätze aus <b>KW {kw(quelle)}</b> werden in <b>KW {kw(ziel)}</b> übernommen ({woche[0].slice(8)}.–{woche[5].slice(8)}.).
      </p>
      <ul className="mb-4 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
        <li>Urlaub, Schule und Krank werden nicht kopiert.</li>
        <li>Tage, an denen jemand in KW {kw(ziel)} schon eingetragen ist, bleiben unverändert.</li>
      </ul>
      <p className="mb-4 font-semibold">{a.neu.length === 0 ? 'Es gibt nichts zu kopieren.' : `${a.neu.length} Einträge werden angelegt.`}</p>
      <div className="grid grid-cols-2 gap-2">
        <Knopf art="sekundaer" onClick={onClose}>
          Abbrechen
        </Knopf>
        <Knopf
          disabled={laeuft || a.neu.length === 0}
          onClick={async () => {
            const ok = await ausfuehren((repo) => anwenden(repo, a, (e) => einsatzTitel(daten, e)), `${a.neu.length} Einträge kopiert`);
            if (ok) onClose();
          }}
        >
          {laeuft ? 'Kopiere …' : 'Kopieren'}
        </Knopf>
      </div>
    </Sheet>
  );
}
