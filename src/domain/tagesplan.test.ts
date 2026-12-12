import { describe, expect, it } from 'vitest';
import type { Snapshot } from '../model/types';
import { tagesplan } from './tagesplan';

const s: Snapshot = {
  mitarbeiter: [
    { id: 'm1', name: 'Bert', email: '', kolonne: 'K1', qualifikation: 'Polier', telefon: '', aktiv: true },
    { id: 'm2', name: 'Anna', email: '', kolonne: 'K1', qualifikation: '', telefon: '', aktiv: true },
    { id: 'm3', name: 'Carl', email: '', kolonne: '', qualifikation: '', telefon: '', aktiv: true },
    { id: 'm4', name: 'Dora', email: '', kolonne: '', qualifikation: '', telefon: '', aktiv: true },
    { id: 'm5', name: 'Egon', email: '', kolonne: '', qualifikation: '', telefon: '', aktiv: false },
  ],
  geraete: [
    { id: 'g1', name: 'Bagger', typ: 'Bagger', kennzeichen: 'GE-1', aktiv: true },
    { id: 'g2', name: 'Lader', typ: '', kennzeichen: '', aktiv: true },
  ],
  baustellen: [
    { id: 'b1', name: 'Zeche', adresse: '', bauleiter: '', start: '', ende: '', status: 'Aktiv', farbe: '#000000' },
    { id: 'b2', name: 'Alpha', adresse: '', bauleiter: '', start: '', ende: '', status: 'Aktiv', farbe: '#000000' },
    { id: 'b3', name: 'Alt', adresse: '', bauleiter: '', start: '', ende: '', status: 'Abgeschlossen', farbe: '#000000' },
  ],
  einsaetze: [
    { id: '1', tag: '2026-12-14', art: 'Baustelle', typ: 'Mitarbeiter', ressourceId: 'm1', baustelleId: 'b1', bemerkung: '6:30 Bauhof' },
    { id: '2', tag: '2026-12-14', art: 'Baustelle', typ: 'Mitarbeiter', ressourceId: 'm2', baustelleId: 'b1', bemerkung: '' },
    { id: '3', tag: '2026-12-14', art: 'Baustelle', typ: 'Geraet', ressourceId: 'g1', baustelleId: 'b1', bemerkung: '' },
    { id: '4', tag: '2026-12-14', art: 'Urlaub', typ: 'Mitarbeiter', ressourceId: 'm3', baustelleId: '', bemerkung: '' },
    { id: '5', tag: '2026-12-15', art: 'Krank', typ: 'Mitarbeiter', ressourceId: 'm4', baustelleId: '', bemerkung: '' },
    { id: '6', tag: '2026-12-14', art: 'Baustelle', typ: 'Mitarbeiter', ressourceId: 'm4', baustelleId: 'b3', bemerkung: '' },
  ],
};

describe('Tagesplan für den PDF-Export', () => {
  const p = tagesplan(s, '2026-12-14');

  it('listet Baustellen alphabetisch, auch abgeschlossene mit Einträgen', () => {
    expect(p.baustellen.map((b) => b.baustelle.name)).toEqual(['Alpha', 'Alt', 'Zeche']);
  });

  it('ordnet Personal und Geräte der Baustelle zu, mit Infos und Bemerkung', () => {
    const zeche = p.baustellen.find((b) => b.baustelle.id === 'b1')!;
    expect(zeche.personal).toEqual([
      { name: 'Anna', info: 'K1', bemerkung: '' },
      { name: 'Bert', info: 'K1 · Polier', bemerkung: '6:30 Bauhof' },
    ]);
    expect(zeche.geraete).toEqual([{ name: 'Bagger', info: 'Bagger · GE-1', bemerkung: '' }]);
  });

  it('führt Abwesenheiten und Freie nur für diesen Tag auf', () => {
    expect(p.abwesend).toEqual([{ art: 'Urlaub', namen: ['Carl'] }]);
    expect(p.freiPersonal).toEqual([]); // Egon ist inaktiv, Dora ist auf "Alt"
    expect(p.freiGeraete).toEqual(['Lader']);
  });
});
