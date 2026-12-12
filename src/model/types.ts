export type Art = 'Baustelle' | 'Urlaub' | 'Schule' | 'Krank';
export const ABWESENHEITEN: Exclude<Art, 'Baustelle'>[] = ['Urlaub', 'Schule', 'Krank'];

export type RessourcenTyp = 'Mitarbeiter' | 'Geraet';
export type BaustellenStatus = 'Geplant' | 'Aktiv' | 'Abgeschlossen';
export const BAUSTELLEN_STATUS: BaustellenStatus[] = ['Geplant', 'Aktiv', 'Abgeschlossen'];

interface Basis {
  id: string;
  etag?: string;
}

export interface Mitarbeiter extends Basis {
  name: string;
  email: string;
  kolonne: string;
  qualifikation: string;
  telefon: string;
  aktiv: boolean;
}

export interface Geraet extends Basis {
  name: string;
  typ: string;
  kennzeichen: string;
  aktiv: boolean;
}

export interface Baustelle extends Basis {
  name: string;
  adresse: string;
  bauleiter: string;
  start: string; // YYYY-MM-DD oder ''
  ende: string; // YYYY-MM-DD oder ''
  status: BaustellenStatus;
  farbe: string; // #rrggbb
}

export interface Einsatz extends Basis {
  tag: string; // YYYY-MM-DD
  art: Art;
  typ: RessourcenTyp;
  ressourceId: string; // ID aus Mitarbeiter oder Geraete
  baustelleId: string; // nur bei art = 'Baustelle', sonst ''
  bemerkung: string;
  titel?: string; // lesbarer Titel für die SharePoint-Ansicht
}

export interface Snapshot {
  mitarbeiter: Mitarbeiter[];
  geraete: Geraet[];
  baustellen: Baustelle[];
  einsaetze: Einsatz[];
}

export type ListKey = keyof Snapshot;
export type ItemOf<K extends ListKey> = Snapshot[K][number];
/** Neues Element: ohne id/etag */
export type NeuOf<K extends ListKey> = Omit<ItemOf<K>, 'id' | 'etag'> & { id?: string; etag?: string };

export type Rolle = 'planer' | 'leser';

export interface Benutzer {
  name: string;
  email: string;
}

export const LEER: Snapshot = { mitarbeiter: [], geraete: [], baustellen: [], einsaetze: [] };
