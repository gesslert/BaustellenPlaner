/** Datumshilfen. Tage werden durchgehend als lokale ISO-Strings YYYY-MM-DD geführt. */

export function isoTag(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const t = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${t}`;
}

export function parseTag(tag: string): Date {
  const [y, m, d] = tag.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // Mittag: unempfindlich gegen Zeitumstellung
}

export function heute(): string {
  return isoTag(new Date());
}

export function plusTage(tag: string, n: number): string {
  const d = parseTag(tag);
  d.setDate(d.getDate() + n);
  return isoTag(d);
}

/** 0 = Montag … 6 = Sonntag */
export function wochentag(tag: string): number {
  return (parseTag(tag).getDay() + 6) % 7;
}

export function montag(tag: string): string {
  return plusTage(tag, -wochentag(tag));
}

/** Montag bis Samstag der Woche, in der `tag` liegt */
export function arbeitswoche(tag: string): string[] {
  const mo = montag(tag);
  return [0, 1, 2, 3, 4, 5].map((i) => plusTage(mo, i));
}

/** Alle Tage von–bis (inklusive). Sonntage werden immer ausgelassen, Samstage optional. */
export function tageZwischen(von: string, bis: string, mitSamstag: boolean): string[] {
  if (bis < von) return [];
  const out: string[] = [];
  for (let t = von; t <= bis; t = plusTage(t, 1)) {
    const wt = wochentag(t);
    if (wt === 6) continue;
    if (wt === 5 && !mitSamstag) continue;
    out.push(t);
    if (out.length > 370) break; // Schutz vor Endlosschleifen bei Tippfehlern
  }
  return out;
}

/** ISO-Kalenderwoche */
export function kw(tag: string): number {
  const d = parseTag(tag);
  const target = new Date(d.valueOf());
  const dayNr = (d.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  const diff = target.valueOf() - firstThursday.valueOf();
  return 1 + Math.round((diff / 86400000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
}

const WT_KURZ = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WT_LANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

export function wtKurz(tag: string): string {
  return WT_KURZ[wochentag(tag)];
}

export function tagLang(tag: string): string {
  const d = parseTag(tag);
  return `${WT_LANG[wochentag(tag)]}, ${d.getDate()}.${d.getMonth() + 1}.`;
}

export function tagKurz(tag: string): string {
  const d = parseTag(tag);
  return `${wtKurz(tag)} ${d.getDate()}.${d.getMonth() + 1}.`;
}
