import type { Benutzer, Einsatz, ItemOf, ListKey, NeuOf, Rolle, Snapshot } from '../model/types';
import type { Aenderungen } from '../domain/plan';

export interface ListenStatus {
  key: ListKey;
  name: string;
  vorhanden: boolean;
  fehlendeSpalten: string[];
}

export class EinrichtungFehlt extends Error {
  constructor() {
    super('Die SharePoint-Listen sind noch nicht eingerichtet.');
  }
}

export interface Repo {
  art: 'graph' | 'demo';
  /** Lädt Änderungen (oder mit voll=true alles neu) und liefert den aktuellen Stand. */
  laden(voll?: boolean): Promise<Snapshot>;
  /** Aktueller Stand ohne Netzwerk */
  stand(): Snapshot;
  speichern<K extends ListKey>(key: K, item: NeuOf<K>): Promise<ItemOf<K>>;
  loeschen(key: ListKey, item: { id: string; etag?: string }): Promise<void>;
  benutzer(): Promise<Benutzer>;
  rolle(): Promise<Rolle>;
  einrichtungStatus(): Promise<ListenStatus[]>;
  einrichten(log: (zeile: string) => void): Promise<void>;
}

/** Führt Aufgaben mit begrenzter Parallelität aus (schont die Graph-Drosselung). */
export async function parallel<T>(aufgaben: (() => Promise<T>)[], max = 4): Promise<T[]> {
  const ergebnisse: T[] = new Array(aufgaben.length);
  let i = 0;
  async function worker() {
    while (i < aufgaben.length) {
      const n = i++;
      ergebnisse[n] = await aufgaben[n]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(max, aufgaben.length) }, worker));
  return ergebnisse;
}

/** Wendet berechnete Plan-Änderungen an: erst löschen, dann anlegen. */
export async function anwenden(repo: Repo, a: Aenderungen, titel: (e: Omit<Einsatz, 'id' | 'etag'>) => string): Promise<void> {
  await parallel(a.loeschen.map((e) => () => repo.loeschen('einsaetze', e)));
  await parallel(a.neu.map((e) => () => repo.speichern('einsaetze', { ...e, titel: titel(e) })));
}
