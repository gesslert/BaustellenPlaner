import { useState } from 'react';
import { useDaten, useToast } from '../data/store';
import { tagKurz } from '../domain/datum';

/** Exportiert den Tagesplan des gewählten Tages als PDF. */
export function PdfKnopf({ tag }: { tag: string }) {
  const { daten } = useDaten();
  const toast = useToast();
  const [laeuft, setLaeuft] = useState(false);

  const exportieren = async () => {
    setLaeuft(true);
    try {
      const { tagesplanPdf, teilenOderSpeichern } = await import('../export/tagesplanPdf');
      const { blob, dateiname } = await tagesplanPdf(daten, tag);
      await teilenOderSpeichern(blob, dateiname);
    } catch (e) {
      toast(`PDF konnte nicht erstellt werden: ${e instanceof Error ? e.message : String(e)}`, 'fehler');
    } finally {
      setLaeuft(false);
    }
  };

  return (
    <button
      onClick={exportieren}
      disabled={laeuft}
      aria-label={`Tagesplan ${tagKurz(tag)} als PDF`}
      className="min-h-10 rounded-lg px-3 text-sm font-semibold text-brand active:bg-orange-50 disabled:opacity-50 dark:text-orange-400 dark:active:bg-orange-950/40"
    >
      {laeuft ? 'PDF …' : 'PDF'}
    </button>
  );
}
