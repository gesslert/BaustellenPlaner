import { describe, expect, it } from 'vitest';
import { ausListItem, istGueltig, LISTEN } from './schema';
import type { Einsatz } from '../model/types';

describe('Feldzuordnung SharePoint ↔ App', () => {
  it('Einsatz hin und zurück', () => {
    const e: Omit<Einsatz, 'id' | 'etag'> = { tag: '2026-12-14', art: 'Baustelle', typ: 'Geraet', ressourceId: '7', baustelleId: '3', bemerkung: 'früh', titel: 'T' };
    const f = LISTEN.einsaetze.zuFeldern(e);
    expect(f).toMatchObject({ Tag: '2026-12-14', Art: 'Baustelle', Ressourcentyp: 'Geraet', RessourceId: '7', BaustelleId: '3', Title: 'T' });
    const zurueck = ausListItem('einsaetze', { id: '42', eTag: '"abc,1"', fields: f });
    expect(zurueck).toEqual({ ...e, id: '42', etag: '"abc,1"' });
  });

  it('Abwesenheit speichert keine Baustelle', () => {
    const f = LISTEN.einsaetze.zuFeldern({ tag: '2026-12-14', art: 'Urlaub', typ: 'Mitarbeiter', ressourceId: '1', baustelleId: '9', bemerkung: '' });
    expect(f.BaustelleId).toBe('');
  });

  it('robust gegen fehlende oder ungültige Werte', () => {
    const m = ausListItem('mitarbeiter', { id: '1', fields: { Title: 'Max' } });
    expect(m).toMatchObject({ name: 'Max', email: '', aktiv: true });
    expect(ausListItem('mitarbeiter', { id: '2', fields: { Title: 'Eva', Aktiv: false } }).aktiv).toBe(false);
    const b = ausListItem('baustellen', { id: '3', fields: { Title: 'X', Status: 'Quatsch', Farbe: 'rot' } });
    expect(b.status).toBe('Aktiv');
    expect(b.farbe).toBe('#64748b');
  });

  it('ignoriert unvollständige Einsätze', () => {
    expect(istGueltig('einsaetze', ausListItem('einsaetze', { id: '1', fields: { Title: 'von Hand' } }))).toBe(false);
    expect(istGueltig('mitarbeiter', ausListItem('mitarbeiter', { id: '1', fields: {} }))).toBe(false);
  });
});
