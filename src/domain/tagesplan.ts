import { ABWESENHEITEN, type Art, type Baustelle, type Snapshot } from '../model/types';
import { baustellenAm, ressourcenName } from './plan';

export interface PlanZeile {
  name: string;
  info: string; // Kolonne/Qualifikation bzw. Typ/Kennzeichen
  bemerkung: string;
}

export interface Tagesplan {
  tag: string;
  baustellen: { baustelle: Baustelle; personal: PlanZeile[]; geraete: PlanZeile[] }[];
  abwesend: { art: Exclude<Art, 'Baustelle'>; namen: string[] }[];
  freiPersonal: string[];
  freiGeraete: string[];
}

const nachName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'de', { numeric: true });

/** Bereitet alle Einträge eines Tages für den Ausdruck auf. */
export function tagesplan(s: Snapshot, tag: string): Tagesplan {
  const amTag = s.einsaetze.filter((e) => e.tag === tag);
  const mitarbeiter = new Map(s.mitarbeiter.map((m) => [m.id, m]));
  const geraete = new Map(s.geraete.map((g) => [g.id, g]));

  // Baustellen: alle aktiven des Tages, dazu solche, auf denen trotzdem jemand eingetragen ist
  const ids = new Set(baustellenAm(s.baustellen, tag).map((b) => b.id));
  for (const e of amTag) if (e.art === 'Baustelle' && e.baustelleId) ids.add(e.baustelleId);

  const baustellen = s.baustellen
    .filter((b) => ids.has(b.id))
    .sort(nachName)
    .map((b) => {
      const hier = amTag.filter((e) => e.art === 'Baustelle' && e.baustelleId === b.id);
      const personal = hier
        .filter((e) => e.typ === 'Mitarbeiter')
        .map((e) => {
          const m = mitarbeiter.get(e.ressourceId);
          return { name: ressourcenName(s, e.typ, e.ressourceId), info: [m?.kolonne, m?.qualifikation].filter(Boolean).join(' · '), bemerkung: e.bemerkung };
        })
        .sort(nachName);
      const ger = hier
        .filter((e) => e.typ === 'Geraet')
        .map((e) => {
          const g = geraete.get(e.ressourceId);
          return { name: ressourcenName(s, e.typ, e.ressourceId), info: [g?.typ, g?.kennzeichen].filter(Boolean).join(' · '), bemerkung: e.bemerkung };
        })
        .sort(nachName);
      return { baustelle: b, personal, geraete: ger };
    });

  const abwesend = ABWESENHEITEN.map((art) => ({
    art,
    namen: amTag
      .filter((e) => e.typ === 'Mitarbeiter' && e.art === art)
      .map((e) => ressourcenName(s, e.typ, e.ressourceId))
      .sort((a, b) => a.localeCompare(b, 'de', { numeric: true })),
  })).filter((a) => a.namen.length > 0);

  const belegt = new Set(amTag.map((e) => `${e.typ}|${e.ressourceId}`));
  const freiPersonal = s.mitarbeiter.filter((m) => m.aktiv && !belegt.has(`Mitarbeiter|${m.id}`)).sort(nachName).map((m) => m.name);
  const freiGeraete = s.geraete.filter((g) => g.aktiv && !belegt.has(`Geraet|${g.id}`)).sort(nachName).map((g) => g.name);

  return { tag, baustellen, abwesend, freiPersonal, freiGeraete };
}
