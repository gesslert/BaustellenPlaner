import type { Snapshot } from '../model/types';
import { kw, parseTag } from '../domain/datum';
import { tagesplan } from '../domain/tagesplan';

const ORANGE = '#ea580c';
const GRAU = '#64748b';
const DUNKEL = '#0f172a';
const ABWESENHEIT_FARBE = { Urlaub: '#15803d', Schule: '#1d4ed8', Krank: '#b91c1c' } as const;

export function datumLang(tag: string): string {
  return parseTag(tag).toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Erzeugt den Tagesplan eines Tages als PDF (A4 hoch). Die PDF-Bibliothek wird erst bei Bedarf geladen. */
export async function tagesplanPdf(s: Snapshot, tag: string): Promise<{ blob: Blob; dateiname: string }> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const p = tagesplan(s, tag);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const B = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const R = 14; // Seitenrand
  let y = 0;

  // Kopf wird am Ende auf jede Seite gezeichnet (auch wenn eine Tabelle selbst umbricht)
  const kopf = () => {
    doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(DUNKEL);
    doc.text('Tagesplan', R, 18);
    doc.setFont('helvetica', 'normal').setFontSize(11).setTextColor(GRAU);
    doc.text(`${datumLang(tag)} · KW ${kw(tag)}`, B - R, 18, { align: 'right' });
    doc.setDrawColor(ORANGE).setLineWidth(0.8).line(R, 22, B - R, 22);
  };
  y = 30;
  const platz = (mm: number) => {
    if (y + mm > H - 18) {
      doc.addPage();
      y = 30;
    }
  };
  const abschnitt = (titel: string) => {
    platz(16);
    doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(DUNKEL);
    doc.text(titel, R, y);
    y += 4;
  };
  const nachTabelle = () => {
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  };
  const tabellenStil = {
    theme: 'grid' as const,
    margin: { left: R, right: R, top: 30, bottom: 18 },
    styles: { font: 'helvetica', fontSize: 10, cellPadding: 1.8, textColor: DUNKEL, lineColor: '#cbd5e1', lineWidth: 0.2 },
    headStyles: { fillColor: '#f1f5f9', textColor: DUNKEL, fontStyle: 'bold' as const },
  };

  // ---- Baustellen ----
  abschnitt(`Baustellen (${p.baustellen.length})`);
  if (p.baustellen.length === 0) {
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(GRAU).text('Keine Baustellen an diesem Tag.', R, y + 4);
    y += 12;
  }
  for (const { baustelle: b, personal, geraete } of p.baustellen) {
    const zeilen = Math.max(1, personal.length + geraete.length);
    platz(Math.min(22 + zeilen * 7, 60)); // Titel nicht allein am Seitenende
    y += 3;
    doc.setFillColor(b.farbe).rect(R, y - 4.5, 2.2, 10, 'F');
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(DUNKEL).text(b.name, R + 5, y);
    const zusatz = [b.adresse, b.bauleiter && `Bauleitung: ${b.bauleiter}`, b.status === 'Abgeschlossen' ? 'abgeschlossen' : ''].filter(Boolean).join('  ·  ');
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(GRAU).text(zusatz || ' ', R + 5, y + 4.5);
    y += 8;
    const body = [
      ...personal.map((z) => ['Personal', z.name, z.info, z.bemerkung]),
      ...geraete.map((z) => ['Gerät', z.name, z.info, z.bemerkung]),
    ];
    autoTable(doc, {
      ...tabellenStil,
      startY: y,
      head: [['', 'Name', 'Info', 'Bemerkung']],
      body: body.length ? body : [['', 'Niemand eingeteilt', '', '']],
      columnStyles: { 0: { cellWidth: 20, textColor: GRAU }, 1: { cellWidth: 52, fontStyle: 'bold' }, 2: { cellWidth: 50 } },
    });
    nachTabelle();
  }

  // ---- Abwesend ----
  if (p.abwesend.length) {
    abschnitt('Abwesend');
    autoTable(doc, {
      ...tabellenStil,
      startY: y,
      body: p.abwesend.map((a) => [a.art, a.namen.join(', ')]),
      columnStyles: { 0: { cellWidth: 28, fontStyle: 'bold' } },
      didParseCell: (d) => {
        if (d.column.index === 0) d.cell.styles.textColor = ABWESENHEIT_FARBE[d.cell.raw as keyof typeof ABWESENHEIT_FARBE] ?? DUNKEL;
      },
    });
    nachTabelle();
  }

  // ---- Nicht eingeteilt ----
  if (p.freiPersonal.length || p.freiGeraete.length) {
    abschnitt('Nicht eingeteilt');
    autoTable(doc, {
      ...tabellenStil,
      startY: y,
      body: [
        ...(p.freiPersonal.length ? [['Personal', p.freiPersonal.join(', ')]] : []),
        ...(p.freiGeraete.length ? [['Geräte', p.freiGeraete.join(', ')]] : []),
      ],
      columnStyles: { 0: { cellWidth: 28, fontStyle: 'bold' } },
    });
    nachTabelle();
  }

  // ---- Fußzeile auf allen Seiten ----
  const stand = new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i);
    kopf();
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(GRAU);
    doc.text(`BaustellenPlaner · Stand ${stand}`, R, H - 8);
    doc.text(`Seite ${i} von ${seiten}`, B - R, H - 8, { align: 'right' });
  }

  return { blob: doc.output('blob'), dateiname: `Tagesplan_${tag}.pdf` };
}

/** Auf dem Handy über „Teilen“ (WhatsApp, Mail, Dateien …), sonst als Download. */
export async function teilenOderSpeichern(blob: Blob, dateiname: string): Promise<void> {
  const datei = new File([blob], dateiname, { type: 'application/pdf' });
  const mobil = window.matchMedia('(pointer: coarse)').matches;
  if (mobil && navigator.canShare?.({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei], title: dateiname.replace('.pdf', '').replace('_', ' ') });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return; // Nutzer hat abgebrochen
      // sonst: auf Download ausweichen
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = dateiname;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
