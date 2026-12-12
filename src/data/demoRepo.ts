import { arbeitswoche, heute, plusTage } from '../domain/datum';
import { HttpError } from '../graph/client';
import { LIST_KEYS } from '../graph/schema';
import type { Benutzer, Einsatz, ItemOf, ListKey, NeuOf, Rolle, Snapshot } from '../model/types';
import type { ListenStatus, Repo } from './repo';

/**
 * Demo-Datenquelle: alles liegt nur im localStorage dieses Browsers.
 * Dient zum Ausprobieren ohne Microsoft-365-Anbindung.
 */
const KEY = 'bp-demo-daten-v1';
const ROLLE_KEY = 'bp-demo-rolle';

function seed(): Snapshot {
  const wochen = [arbeitswoche(heute()), arbeitswoche(plusTage(heute(), 7))];
  const woche = wochen[0];
  const mitarbeiter = [
    ['Jonas Becker', 'Kolonne 1', 'Polier'],
    ['Lena Wagner', 'Kolonne 1', 'Maurerin'],
    ['Mehmet Yilmaz', 'Kolonne 1', 'Maurer'],
    ['Paul Schneider', 'Kolonne 2', 'Vorarbeiter'],
    ['Sara Fischer', 'Kolonne 2', 'Baggerfahrerin'],
    ['Tim Hoffmann', 'Kolonne 2', 'Helfer'],
    ['Anna Schulz', 'Azubis', 'Auszubildende'],
    ['Lukas Weber', 'Azubis', 'Auszubildender'],
  ].map(([name, kolonne, qualifikation], i) => ({
    id: `m${i + 1}`,
    etag: '1',
    name,
    email: `${name.split(' ')[0].toLowerCase()}@demo.example`,
    kolonne,
    qualifikation,
    telefon: '',
    aktiv: true,
  }));
  const geraete = [
    ['Minibagger 1,8 t', 'Bagger', 'GE-101'],
    ['Radlader', 'Lader', 'GE-102'],
    ['Rüttelplatte', 'Verdichtung', 'GE-201'],
    ['Pritsche 3,5 t', 'Fahrzeug', 'B-AU 123'],
  ].map(([name, typ, kennzeichen], i) => ({ id: `g${i + 1}`, etag: '1', name, typ, kennzeichen, aktiv: true }));
  const baustellen = [
    ['EFH Lindenweg 4', 'Lindenweg 4, 12345 Musterstadt', '#2563eb'],
    ['Kita Sonnenschein', 'Schulstraße 12, 12345 Musterstadt', '#16a34a'],
    ['Sanierung Rathaus', 'Marktplatz 1, 12345 Musterstadt', '#9333ea'],
    ['Kanal Bahnhofstraße', 'Bahnhofstraße, 12345 Musterstadt', '#ca8a04'],
  ].map(([name, adresse, farbe], i) => ({
    id: `b${i + 1}`,
    etag: '1',
    name,
    adresse,
    bauleiter: 'Paul Schneider',
    start: '',
    ende: '',
    status: 'Aktiv' as const,
    farbe,
  }));
  let n = 0;
  const einsaetze: Einsatz[] = [];
  const add = (tag: string, typ: Einsatz['typ'], ressourceId: string, art: Einsatz['art'], baustelleId = '') =>
    einsaetze.push({ id: `e${++n}`, etag: '1', tag, typ, ressourceId, art, baustelleId, bemerkung: '' });
  for (const tag of wochen.flatMap((w) => w.slice(0, 5))) {
    add(tag, 'Mitarbeiter', 'm1', 'Baustelle', 'b1');
    add(tag, 'Mitarbeiter', 'm2', 'Baustelle', 'b1');
    add(tag, 'Mitarbeiter', 'm4', 'Baustelle', 'b4');
    add(tag, 'Mitarbeiter', 'm5', 'Baustelle', 'b4');
    add(tag, 'Geraet', 'g1', 'Baustelle', 'b4');
    add(tag, 'Geraet', 'g4', 'Baustelle', 'b1');
  }
  wochen[1].slice(0, 5).forEach((t) => add(t, 'Mitarbeiter', 'm3', 'Urlaub'));
  woche.slice(0, 5).forEach((t) => add(t, 'Mitarbeiter', 'm3', 'Baustelle', 'b2'));
  add(wochen[1][1], 'Mitarbeiter', 'm8', 'Schule');
  add(woche[1], 'Mitarbeiter', 'm7', 'Schule');
  add(woche[2], 'Mitarbeiter', 'm7', 'Schule');
  add(heute(), 'Mitarbeiter', 'm6', 'Krank');
  add(plusTage(heute(), 1), 'Mitarbeiter', 'm6', 'Krank');
  return { mitarbeiter, geraete, baustellen, einsaetze: einsaetze.filter((e, i, a) => a.findIndex((x) => x.typ === e.typ && x.ressourceId === e.ressourceId && x.tag === e.tag) === i) };
}

const pause = () => new Promise((r) => setTimeout(r, 120));

export class DemoRepo implements Repo {
  art = 'demo' as const;
  private daten: Snapshot;

  constructor() {
    const roh = localStorage.getItem(KEY);
    this.daten = roh ? (JSON.parse(roh) as Snapshot) : seed();
    this.sichern();
  }

  private sichern() {
    localStorage.setItem(KEY, JSON.stringify(this.daten));
  }

  stand(): Snapshot {
    return structuredClone(this.daten);
  }

  async laden(): Promise<Snapshot> {
    await pause();
    // Änderungen aus anderen Tabs übernehmen
    const roh = localStorage.getItem(KEY);
    if (roh) this.daten = JSON.parse(roh) as Snapshot;
    return this.stand();
  }

  async speichern<K extends ListKey>(key: K, item: NeuOf<K>): Promise<ItemOf<K>> {
    await pause();
    const liste = this.daten[key] as ItemOf<K>[];
    if (item.id) {
      const i = liste.findIndex((x) => x.id === item.id);
      if (i < 0) throw new HttpError(404, 'Eintrag nicht gefunden');
      if (item.etag && liste[i].etag !== item.etag) throw new HttpError(412, 'Eintrag wurde inzwischen geändert');
      const neu = { ...item, etag: String(Number(liste[i].etag ?? 0) + 1) } as ItemOf<K>;
      liste[i] = neu;
      this.sichern();
      return neu;
    }
    const neu = { ...item, id: `${key[0]}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, etag: '1' } as ItemOf<K>;
    liste.push(neu);
    this.sichern();
    return neu;
  }

  async loeschen(key: ListKey, item: { id: string }): Promise<void> {
    await pause();
    (this.daten[key] as { id: string }[]) = (this.daten[key] as { id: string }[]).filter((x) => x.id !== item.id);
    this.sichern();
  }

  async benutzer(): Promise<Benutzer> {
    const m = this.daten.mitarbeiter[0];
    return { name: m?.name ?? 'Demo', email: m?.email ?? 'demo@demo.example' };
  }

  async rolle(): Promise<Rolle> {
    return (localStorage.getItem(ROLLE_KEY) as Rolle) || 'planer';
  }

  static rolleSetzen(r: Rolle) {
    localStorage.setItem(ROLLE_KEY, r);
  }

  static zuruecksetzen() {
    localStorage.removeItem(KEY);
  }

  async einrichtungStatus(): Promise<ListenStatus[]> {
    return LIST_KEYS.map((key) => ({ key, name: key, vorhanden: true, fehlendeSpalten: [] }));
  }

  async einrichten(log: (z: string) => void): Promise<void> {
    log('Demo-Modus: keine Einrichtung nötig.');
  }
}
