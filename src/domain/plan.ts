import type { Art, Baustelle, Einsatz, RessourcenTyp, Snapshot } from '../model/types';
import { plusTage } from './datum';

export interface Zuweisung {
  typ: RessourcenTyp;
  ressourceId: string;
  tage: string[];
  art: Art;
  baustelleId: string; // '' bei Abwesenheit
  bemerkung: string;
}

export interface Aenderungen {
  neu: Omit<Einsatz, 'id' | 'etag'>[];
  loeschen: Einsatz[];
}

/** Einsätze einer Ressource an bestimmten Tagen */
export function einsaetzeVon(einsaetze: Einsatz[], typ: RessourcenTyp, ressourceId: string, tage?: string[]): Einsatz[] {
  const set = tage ? new Set(tage) : null;
  return einsaetze.filter((e) => e.typ === typ && e.ressourceId === ressourceId && (!set || set.has(e.tag)));
}

export function einsatzAm(einsaetze: Einsatz[], typ: RessourcenTyp, ressourceId: string, tag: string): Einsatz | undefined {
  return einsaetze.find((e) => e.typ === typ && e.ressourceId === ressourceId && e.tag === tag);
}

function gleich(e: Einsatz, z: Zuweisung): boolean {
  return e.art === z.art && (z.art !== 'Baustelle' || e.baustelleId === z.baustelleId);
}

/**
 * Einträge, die einer Zuweisung im Weg stehen (gleiche Ressource, gleicher Tag, aber etwas anderes).
 * Identische Einträge zählen nicht als Konflikt.
 */
export function konflikte(einsaetze: Einsatz[], z: Zuweisung): Einsatz[] {
  return einsaetzeVon(einsaetze, z.typ, z.ressourceId, z.tage).filter((e) => !gleich(e, z));
}

export function pruefeZuweisung(z: Zuweisung): string | null {
  if (z.tage.length === 0) return 'Keine Tage ausgewählt.';
  if (z.typ === 'Geraet' && z.art !== 'Baustelle') return 'Geräte können nur Baustellen zugeteilt werden.';
  if (z.art === 'Baustelle' && !z.baustelleId) return 'Bitte eine Baustelle wählen.';
  return null;
}

/**
 * Berechnet die Änderungen für eine Zuweisung. Pro Ressource und Tag gibt es höchstens einen Eintrag:
 * Abweichende Einträge werden ersetzt, identische bleiben unverändert.
 */
export function planeZuweisung(einsaetze: Einsatz[], z: Zuweisung): Aenderungen {
  const fehler = pruefeZuweisung(z);
  if (fehler) throw new Error(fehler);
  const vorhanden = einsaetzeVon(einsaetze, z.typ, z.ressourceId, z.tage);
  const loeschen = vorhanden.filter((e) => !gleich(e, z) || e.bemerkung !== z.bemerkung);
  const bleibt = new Set(vorhanden.filter((e) => !loeschen.includes(e)).map((e) => e.tag));
  // doppelte Einträge am selben Tag (z. B. durch gleichzeitige Bearbeitung) aufräumen
  const gesehen = new Set<string>();
  for (const e of vorhanden) {
    if (loeschen.includes(e)) continue;
    if (gesehen.has(e.tag)) loeschen.push(e);
    gesehen.add(e.tag);
  }
  const neu = z.tage
    .filter((t) => !bleibt.has(t))
    .map((tag) => ({
      tag,
      art: z.art,
      typ: z.typ,
      ressourceId: z.ressourceId,
      baustelleId: z.art === 'Baustelle' ? z.baustelleId : '',
      bemerkung: z.bemerkung,
    }));
  return { neu, loeschen };
}

/**
 * Kopiert die Baustellen-Einsätze einer Woche in eine andere. Abwesenheiten werden nicht kopiert,
 * belegte Tage (egal womit) in der Zielwoche bleiben unangetastet.
 */
export function kopiereWoche(einsaetze: Einsatz[], quellMontag: string, zielMontag: string, ressourceAktiv: (e: Einsatz) => boolean): Aenderungen {
  const quellTage = new Set([0, 1, 2, 3, 4, 5].map((i) => plusTage(quellMontag, i)));
  const versatz = Math.round((Date.parse(zielMontag) - Date.parse(quellMontag)) / 86400000);
  const belegt = new Set(einsaetze.map((e) => `${e.typ}|${e.ressourceId}|${e.tag}`));
  const neu: Aenderungen['neu'] = [];
  for (const e of einsaetze) {
    if (!quellTage.has(e.tag) || e.art !== 'Baustelle' || !ressourceAktiv(e)) continue;
    const tag = plusTage(e.tag, versatz);
    const key = `${e.typ}|${e.ressourceId}|${tag}`;
    if (belegt.has(key)) continue;
    belegt.add(key);
    neu.push({ tag, art: 'Baustelle', typ: e.typ, ressourceId: e.ressourceId, baustelleId: e.baustelleId, bemerkung: e.bemerkung });
  }
  return { neu, loeschen: [] };
}

/** Baustellen, die an einem Tag zur Auswahl stehen */
export function baustellenAm(baustellen: Baustelle[], tag: string): Baustelle[] {
  return baustellen
    .filter((b) => b.status !== 'Abgeschlossen')
    .filter((b) => (!b.start || b.start <= tag) && (!b.ende || b.ende >= tag))
    .sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
}

export function ressourcenName(s: Snapshot, typ: RessourcenTyp, id: string): string {
  const liste = typ === 'Mitarbeiter' ? s.mitarbeiter : s.geraete;
  return liste.find((r) => r.id === id)?.name ?? '(unbekannt)';
}

/** Lesbarer Titel für die SharePoint-Listenansicht */
export function einsatzTitel(s: Snapshot, e: Omit<Einsatz, 'id' | 'etag'>): string {
  const was = e.art === 'Baustelle' ? (s.baustellen.find((b) => b.id === e.baustelleId)?.name ?? 'Baustelle') : e.art;
  return `${e.tag} · ${ressourcenName(s, e.typ, e.ressourceId)} · ${was}`;
}
