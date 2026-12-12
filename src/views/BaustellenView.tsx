import { useState } from 'react';
import type { Baustelle } from '../model/types';
import { arbeitswoche, tagKurz } from '../domain/datum';
import { baustellenAm, ressourcenName } from '../domain/plan';
import { useDaten } from '../data/store';
import { Kopf, Leer, mapsLink, Sheet, Tagesleiste, useWischTag } from '../ui/komponenten';
import { BaustellenKarte } from './BaustellenKarte';
import { PdfKnopf } from '../ui/PdfKnopf';

/** Wer und was ist an welchem Tag auf welcher Baustelle (für alle lesbar) */
export function BaustellenView({ tag, setTag }: { tag: string; setTag: (t: string) => void }) {
  const { daten } = useDaten();
  const [detail, setDetail] = useState<Baustelle | null>(null);
  const wisch = useWischTag(tag, setTag);
  const liste = baustellenAm(daten.baustellen, tag);
  const amTag = daten.einsaetze.filter((e) => e.tag === tag && e.art === 'Baustelle');

  return (
    <div {...wisch} className="min-h-full">
      <Kopf titel="Baustellen" rechts={<PdfKnopf tag={tag} />} unter={<Tagesleiste tag={tag} setTag={setTag} />} />
      <div className="space-y-3 p-3">
        {liste.map((b) => (
          <BaustellenKarte key={b.id} baustelle={b} daten={daten} einsaetze={amTag.filter((e) => e.baustelleId === b.id)} onTitel={() => setDetail(b)} />
        ))}
        {liste.length === 0 && <Leer>Keine aktiven Baustellen an diesem Tag.</Leer>}
      </div>
      <Sheet offen={!!detail} onClose={() => setDetail(null)} titel={detail?.name ?? ''}>
        {detail && (
          <div className="space-y-3">
            {detail.adresse && (
              <a href={mapsLink(detail.adresse)} target="_blank" rel="noreferrer" className="flex min-h-10 items-center gap-2 text-brand dark:text-orange-400">
                <span aria-hidden>📍</span> {detail.adresse}
              </a>
            )}
            {detail.bauleiter && <p className="text-sm text-slate-600 dark:text-slate-300">Bauleitung: {detail.bauleiter}</p>}
            <h3 className="pt-2 text-sm font-bold text-slate-500 dark:text-slate-400">Diese Woche</h3>
            <ul className="divide-y divide-slate-100 dark:divide-slate-700">
              {arbeitswoche(tag).map((t) => {
                const es = daten.einsaetze.filter((e) => e.tag === t && e.art === 'Baustelle' && e.baustelleId === detail.id);
                return (
                  <li key={t} className="py-2">
                    <div className="text-sm font-semibold">{tagKurz(t)}</div>
                    <div className="text-sm text-slate-600 dark:text-slate-300">{es.length ? es.map((e) => (e.typ === 'Geraet' ? '🚜 ' : '') + ressourcenName(daten, e.typ, e.ressourceId)).join(', ') : '–'}</div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Sheet>
    </div>
  );
}
