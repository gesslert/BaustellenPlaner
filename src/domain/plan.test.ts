import { describe, expect, it } from 'vitest';
import type { Einsatz } from '../model/types';
import { arbeitswoche, kw, montag, tageZwischen } from './datum';
import { baustellenAm, konflikte, kopiereWoche, planeZuweisung, pruefeZuweisung, type Zuweisung } from './plan';

let n = 0;
const e = (tag: string, ressourceId: string, art: Einsatz['art'], baustelleId = '', typ: Einsatz['typ'] = 'Mitarbeiter'): Einsatz => ({
  id: `x${++n}`,
  tag,
  ressourceId,
  art,
  baustelleId,
  typ,
  bemerkung: '',
});

const z = (teil: Partial<Zuweisung>): Zuweisung => ({ typ: 'Mitarbeiter', ressourceId: 'm1', tage: ['2026-12-14'], art: 'Baustelle', baustelleId: 'b1', bemerkung: '', ...teil });

describe('Datum', () => {
  it('liefert Montag bis Samstag', () => {
    expect(arbeitswoche('2026-12-17')).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']);
    expect(montag('2026-12-20')).toBe('2026-12-14'); // Sonntag gehört zur Woche davor
  });
  it('überspringt Sonntage immer und Samstage optional', () => {
    expect(tageZwischen('2026-12-11', '2026-12-15', false)).toEqual(['2026-12-11', '2026-12-14', '2026-12-15']);
    expect(tageZwischen('2026-12-11', '2026-12-15', true)).toEqual(['2026-12-11', '2026-12-12', '2026-12-14', '2026-12-15']);
    expect(tageZwischen('2026-12-15', '2026-12-11', true)).toEqual([]);
  });
  it('berechnet die Kalenderwoche', () => {
    expect(kw('2026-12-14')).toBe(51);
    expect(kw('2027-01-01')).toBe(53);
    expect(kw('2025-12-29')).toBe(1);
  });
});

describe('Konflikte', () => {
  const bestand = [e('2026-12-14', 'm1', 'Baustelle', 'b2'), e('2026-12-15', 'm1', 'Urlaub'), e('2026-12-16', 'm1', 'Baustelle', 'b1')];
  it('meldet andere Baustelle und Abwesenheit, nicht aber identische Einträge', () => {
    const k = konflikte(bestand, z({ tage: ['2026-12-14', '2026-12-15', '2026-12-16'] }));
    expect(k.map((x) => x.tag)).toEqual(['2026-12-14', '2026-12-15']);
  });
  it('Abwesenheit gegen Baustelle ist ein Konflikt', () => {
    expect(konflikte(bestand, z({ art: 'Krank', baustelleId: '', tage: ['2026-12-16'] }))).toHaveLength(1);
  });
  it('betrifft nur dieselbe Ressource', () => {
    expect(konflikte(bestand, z({ ressourceId: 'm2', tage: ['2026-12-14'] }))).toHaveLength(0);
  });
});

describe('Zuweisung planen', () => {
  it('ersetzt abweichende Einträge und legt fehlende Tage an', () => {
    const bestand = [e('2026-12-14', 'm1', 'Baustelle', 'b2'), e('2026-12-16', 'm1', 'Baustelle', 'b1')];
    const a = planeZuweisung(bestand, z({ tage: ['2026-12-14', '2026-12-15', '2026-12-16'] }));
    expect(a.loeschen.map((x) => x.tag)).toEqual(['2026-12-14']);
    expect(a.neu.map((x) => x.tag)).toEqual(['2026-12-14', '2026-12-15']);
  });
  it('Urlaubswoche: ein Eintrag pro Tag ohne Baustelle', () => {
    const tage = tageZwischen('2026-12-14', '2026-12-20', false);
    const a = planeZuweisung([], z({ art: 'Urlaub', baustelleId: 'b1', tage }));
    expect(a.neu).toHaveLength(5);
    expect(a.neu.every((x) => x.art === 'Urlaub' && x.baustelleId === '')).toBe(true);
  });
  it('räumt doppelte Einträge am selben Tag auf', () => {
    const bestand = [e('2026-12-14', 'm1', 'Baustelle', 'b1'), e('2026-12-14', 'm1', 'Baustelle', 'b1')];
    const a = planeZuweisung(bestand, z({}));
    expect(a.loeschen).toHaveLength(1);
    expect(a.neu).toHaveLength(0);
  });
  it('Geräte können nicht abwesend sein', () => {
    expect(pruefeZuweisung(z({ typ: 'Geraet', art: 'Krank' }))).not.toBeNull();
    expect(() => planeZuweisung([], z({ typ: 'Geraet', art: 'Urlaub' }))).toThrow();
  });
});

describe('Woche kopieren', () => {
  it('kopiert nur Baustellen-Einsätze in freie Tage der Zielwoche', () => {
    const bestand = [
      e('2026-12-07', 'm1', 'Baustelle', 'b1'),
      e('2026-12-08', 'm1', 'Urlaub'),
      e('2026-12-07', 'm2', 'Baustelle', 'b2'),
      e('2026-12-14', 'm2', 'Krank'), // Ziel schon belegt
      e('2026-12-07', 'g1', 'Baustelle', 'b1', 'Geraet'),
    ];
    const a = kopiereWoche(bestand, '2026-12-07', '2026-12-14', () => true);
    expect(a.neu.map((x) => `${x.ressourceId}@${x.tag}`).sort()).toEqual(['g1@2026-12-14', 'm1@2026-12-14']);
  });
  it('lässt inaktive Ressourcen weg', () => {
    const a = kopiereWoche([e('2026-12-07', 'm1', 'Baustelle', 'b1')], '2026-12-07', '2026-12-14', () => false);
    expect(a.neu).toHaveLength(0);
  });
});

describe('Baustellen am Tag', () => {
  it('filtert nach Status und Zeitraum', () => {
    const b = (id: string, status: 'Aktiv' | 'Abgeschlossen', start = '', ende = '') => ({ id, name: id, adresse: '', bauleiter: '', start, ende, status, farbe: '#000000' });
    const liste = [b('a', 'Aktiv'), b('b', 'Abgeschlossen'), b('c', 'Aktiv', '2026-12-15'), b('d', 'Aktiv', '', '2026-12-13')];
    expect(baustellenAm(liste, '2026-12-14').map((x) => x.id)).toEqual(['a']);
  });
});
