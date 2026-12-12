import { heute, plusTage, tagLang, wochentag } from '../domain/datum';
import { ressourcenName } from '../domain/plan';
import { useBenutzer, useDaten } from '../data/store';
import { EinsatzBadge, Kopf, Leer, mapsLink } from '../ui/komponenten';

/** „Mein Einsatz“: was steht für mich heute und in den nächsten Tagen an? */
export function HeuteView() {
  const { daten, isLoading } = useDaten();
  const benutzer = useBenutzer();
  const ich = benutzer ? daten.mitarbeiter.find((m) => m.email && m.email.toLowerCase() === benutzer.email.toLowerCase()) : undefined;

  const h = heute();
  const tage = Array.from({ length: 8 }, (_, i) => plusTage(h, i)).filter((t) => wochentag(t) !== 6);

  return (
    <div>
      <Kopf titel={ich ? `Hallo ${ich.name.split(' ')[0]}` : 'Mein Einsatz'} />
      {!ich && !isLoading && benutzer && (
        <div className="m-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50 p-4 text-sm text-amber-900 dark:text-amber-200">
          Dein Konto <b>{benutzer.email}</b> ist noch keinem Mitarbeiter zugeordnet. Ein Planer muss unter „Mehr → Stammdaten“ bei deinem Namen diese E-Mail-Adresse eintragen.
        </div>
      )}
      {ich && (
        <div className="space-y-3 p-3">
          {tage.map((tag) => {
            const e = daten.einsaetze.find((x) => x.typ === 'Mitarbeiter' && x.ressourceId === ich.id && x.tag === tag);
            const b = e?.art === 'Baustelle' ? daten.baustellen.find((x) => x.id === e.baustelleId) : undefined;
            const team = b ? daten.einsaetze.filter((x) => x.tag === tag && x.art === 'Baustelle' && x.baustelleId === b.id && !(x.typ === 'Mitarbeiter' && x.ressourceId === ich.id)) : [];
            const istHeute = tag === h;
            if (!e && wochentag(tag) === 5 && !istHeute) return null; // freier Samstag: nicht anzeigen
            return (
              <article key={tag} className={`overflow-hidden rounded-2xl bg-white dark:bg-slate-800 shadow-sm ${istHeute ? 'ring-2 ring-brand' : ''}`}>
                <div className="flex items-center justify-between gap-2 px-4 pt-3">
                  <span className={`text-sm font-bold ${istHeute ? 'text-brand dark:text-orange-400' : 'text-slate-500 dark:text-slate-400'}`}>{istHeute ? `Heute · ${tagLang(tag)}` : tagLang(tag)}</span>
                  {e ? <EinsatzBadge art={e.art} baustelle={b} klein /> : <span className="text-sm text-slate-400 dark:text-slate-500">nicht eingeteilt</span>}
                </div>
                {b ? (
                  <div className="px-4 pt-1 pb-3">
                    <h2 className={`font-bold ${istHeute ? 'text-2xl' : 'text-lg'}`}>{b.name}</h2>
                    {b.adresse && (
                      <a href={mapsLink(b.adresse)} target="_blank" rel="noreferrer" className="mt-1 flex min-h-10 items-center gap-2 text-brand dark:text-orange-400 underline-offset-2 active:underline">
                        <span aria-hidden>📍</span>
                        <span>{b.adresse}</span>
                      </a>
                    )}
                    {b.bauleiter && <p className="text-sm text-slate-600 dark:text-slate-300">Bauleitung: {b.bauleiter}</p>}
                    {e?.bemerkung && <p className="mt-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">{e.bemerkung}</p>}
                    {team.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {team.map((x) => (
                          <span key={x.id} className="rounded-full bg-slate-100 dark:bg-slate-900 px-3 py-1 text-sm">
                            {x.typ === 'Geraet' && <span aria-hidden>🚜 </span>}
                            {ressourcenName(daten, x.typ, x.ressourceId)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="px-4 pb-3">{e?.bemerkung && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{e.bemerkung}</p>}</div>
                )}
              </article>
            );
          })}
        </div>
      )}
      {isLoading && <Leer>Lade …</Leer>}
    </div>
  );
}
