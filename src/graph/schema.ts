/**
 * SharePoint-Listen der App: Spaltendefinitionen (für die Einrichtung) und die Zuordnung
 * SharePoint-Felder ↔ App-Typen. Bewusst nur einfache Spaltentypen (Text, Ja/Nein, Auswahl),
 * damit es keine Zeitzonen- oder Lookup-Probleme gibt.
 */
import type { Art, Baustelle, BaustellenStatus, Einsatz, Geraet, ItemOf, ListKey, Mitarbeiter, RessourcenTyp } from '../model/types';

export type Felder = Record<string, unknown>;

export interface SpalteDef {
  name: string;
  displayName?: string;
  text?: Record<string, never>;
  boolean?: Record<string, never>;
  choice?: { choices: string[]; displayAs: 'dropDownMenu' };
  indexed?: boolean;
}

interface ListenDef<K extends ListKey> {
  displayName: string;
  beschreibung: string;
  spalten: SpalteDef[];
  ausFeldern: (id: string, f: Felder, etag?: string) => ItemOf<K>;
  zuFeldern: (item: Omit<ItemOf<K>, 'id' | 'etag'>) => Felder;
}

const text = (name: string, displayName?: string, indexed = false): SpalteDef => ({ name, displayName, text: {}, indexed });
const janein = (name: string): SpalteDef => ({ name, boolean: {} });
const auswahl = (name: string, choices: string[], indexed = false): SpalteDef => ({ name, choice: { choices, displayAs: 'dropDownMenu' }, indexed });

const s = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const b = (v: unknown): boolean => v !== false && v !== 0 && v !== '0' && v !== 'false';

const mitarbeiter: ListenDef<'mitarbeiter'> = {
  displayName: 'Mitarbeiter',
  beschreibung: 'BaustellenPlaner: Mitarbeiter',
  spalten: [text('Email', 'E-Mail'), text('Kolonne'), text('Qualifikation'), text('Telefon'), janein('Aktiv')],
  ausFeldern: (id, f, etag): Mitarbeiter => ({
    id,
    etag,
    name: s(f.Title),
    email: s(f.Email),
    kolonne: s(f.Kolonne),
    qualifikation: s(f.Qualifikation),
    telefon: s(f.Telefon),
    aktiv: b(f.Aktiv),
  }),
  zuFeldern: (m) => ({ Title: m.name, Email: m.email, Kolonne: m.kolonne, Qualifikation: m.qualifikation, Telefon: m.telefon, Aktiv: m.aktiv }),
};

const geraete: ListenDef<'geraete'> = {
  displayName: 'Geraete',
  beschreibung: 'BaustellenPlaner: Geräte und Maschinen',
  spalten: [text('Typ'), text('Kennzeichen', 'Kennzeichen/Inventarnr.'), janein('Aktiv')],
  ausFeldern: (id, f, etag): Geraet => ({ id, etag, name: s(f.Title), typ: s(f.Typ), kennzeichen: s(f.Kennzeichen), aktiv: b(f.Aktiv) }),
  zuFeldern: (g) => ({ Title: g.name, Typ: g.typ, Kennzeichen: g.kennzeichen, Aktiv: g.aktiv }),
};

const STATUS: BaustellenStatus[] = ['Geplant', 'Aktiv', 'Abgeschlossen'];

const baustellen: ListenDef<'baustellen'> = {
  displayName: 'Baustellen',
  beschreibung: 'BaustellenPlaner: Baustellen',
  spalten: [text('Adresse'), text('Bauleiter'), text('Start', 'Start (JJJJ-MM-TT)'), text('Ende', 'Ende (JJJJ-MM-TT)'), auswahl('Status', STATUS), text('Farbe')],
  ausFeldern: (id, f, etag): Baustelle => ({
    id,
    etag,
    name: s(f.Title),
    adresse: s(f.Adresse),
    bauleiter: s(f.Bauleiter),
    start: s(f.Start),
    ende: s(f.Ende),
    status: STATUS.includes(f.Status as BaustellenStatus) ? (f.Status as BaustellenStatus) : 'Aktiv',
    farbe: /^#[0-9a-f]{6}$/i.test(s(f.Farbe)) ? s(f.Farbe) : '#64748b',
  }),
  zuFeldern: (x) => ({ Title: x.name, Adresse: x.adresse, Bauleiter: x.bauleiter, Start: x.start, Ende: x.ende, Status: x.status, Farbe: x.farbe }),
};

const ARTEN: Art[] = ['Baustelle', 'Urlaub', 'Schule', 'Krank'];

const einsaetze: ListenDef<'einsaetze'> = {
  displayName: 'Einsaetze',
  beschreibung: 'BaustellenPlaner: Tageseinsätze und Abwesenheiten',
  spalten: [
    text('Tag', 'Tag (JJJJ-MM-TT)', true),
    auswahl('Art', ARTEN),
    auswahl('Ressourcentyp', ['Mitarbeiter', 'Geraet']),
    text('RessourceId'),
    text('BaustelleId'),
    text('Bemerkung'),
  ],
  ausFeldern: (id, f, etag): Einsatz => ({
    id,
    etag,
    tag: s(f.Tag),
    art: ARTEN.includes(f.Art as Art) ? (f.Art as Art) : 'Baustelle',
    typ: (f.Ressourcentyp === 'Geraet' ? 'Geraet' : 'Mitarbeiter') as RessourcenTyp,
    ressourceId: s(f.RessourceId),
    baustelleId: s(f.BaustelleId),
    bemerkung: s(f.Bemerkung),
    titel: s(f.Title),
  }),
  zuFeldern: (e) => ({
    Title: e.titel ?? e.tag,
    Tag: e.tag,
    Art: e.art,
    Ressourcentyp: e.typ,
    RessourceId: e.ressourceId,
    BaustelleId: e.art === 'Baustelle' ? e.baustelleId : '',
    Bemerkung: e.bemerkung,
  }),
};

export const LISTEN: { [K in ListKey]: ListenDef<K> } = { mitarbeiter, geraete, baustellen, einsaetze };
export const LIST_KEYS: ListKey[] = ['mitarbeiter', 'geraete', 'baustellen', 'einsaetze'];

/** Ein Graph-listItem (mit expand=fields) in einen App-Typ umwandeln */
export function ausListItem<K extends ListKey>(key: K, item: { id: string; eTag?: string; fields?: Felder }): ItemOf<K> {
  return LISTEN[key].ausFeldern(item.id, item.fields ?? {}, item.eTag) as ItemOf<K>;
}

/** Einsätze ohne gültigen Tag oder ohne Ressource ignorieren (z. B. von Hand in SharePoint angelegte Zeilen) */
export function istGueltig<K extends ListKey>(key: K, item: ItemOf<K>): boolean {
  if (key === 'einsaetze') {
    const e = item as Einsatz;
    return /^\d{4}-\d{2}-\d{2}$/.test(e.tag) && Boolean(e.ressourceId);
  }
  return Boolean((item as { name: string }).name);
}
