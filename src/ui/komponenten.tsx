import { useEffect, useRef, type ReactNode } from 'react';
import type { Art, Baustelle } from '../model/types';
import { arbeitswoche, heute, kw, parseTag, plusTage, tagLang, wtKurz } from '../domain/datum';

/* ---------- Farben und Abzeichen ---------- */

export const ABWESENHEIT_STIL: Record<Exclude<Art, 'Baustelle'>, { farbe: string; icon: string }> = {
  Urlaub: { farbe: '#15803d', icon: '🌴' },
  Schule: { farbe: '#1d4ed8', icon: '🎓' },
  Krank: { farbe: '#b91c1c', icon: '🤒' },
};

export function Badge({ farbe, children, klein }: { farbe: string; children: ReactNode; klein?: boolean }) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1 truncate rounded-full font-semibold text-white ${klein ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'}`}
      style={{ backgroundColor: farbe }}
    >
      {children}
    </span>
  );
}

export function EinsatzBadge({ art, baustelle, klein }: { art: Art; baustelle?: Baustelle; klein?: boolean }) {
  if (art === 'Baustelle') {
    return (
      <Badge farbe={baustelle?.farbe ?? '#64748b'} klein={klein}>
        <span className="truncate">{baustelle?.name ?? 'Baustelle?'}</span>
      </Badge>
    );
  }
  const st = ABWESENHEIT_STIL[art];
  return (
    <Badge farbe={st.farbe} klein={klein}>
      <span aria-hidden>{st.icon}</span> {art}
    </Badge>
  );
}

/* ---------- Kopfzeile ---------- */

export function Kopf({ titel, rechts, unter }: { titel: string; rechts?: ReactNode; unter?: ReactNode }) {
  return (
    <header className="safe-top sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 shadow-sm backdrop-blur">
      <div className="flex min-h-14 items-center justify-between gap-2 px-4">
        <h1 className="truncate text-lg font-bold">{titel}</h1>
        <div className="flex shrink-0 items-center gap-1">{rechts}</div>
      </div>
      {unter}
    </header>
  );
}

/* ---------- Tagesleiste Mo–Sa mit Wochenwechsel ---------- */

export function Tagesleiste({ tag, setTag }: { tag: string; setTag: (t: string) => void }) {
  const woche = arbeitswoche(tag);
  const h = heute();
  return (
    <div className="px-2 pb-2">
      <div className="flex items-center justify-between px-2 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
        <span>
          KW {kw(tag)} · {parseTag(woche[0]).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}
        </span>
        {tag !== h && (
          <button className="rounded px-2 py-1 font-semibold text-brand dark:text-orange-400" onClick={() => setTag(h)}>
            Heute
          </button>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button aria-label="Vorige Woche" className="h-12 w-8 shrink-0 rounded-lg text-xl text-slate-500 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-900" onClick={() => setTag(plusTage(tag, -7))}>
          ‹
        </button>
        {woche.map((t) => {
          const aktiv = t === tag;
          return (
            <button
              key={t}
              onClick={() => setTag(t)}
              className={`flex h-12 flex-1 flex-col items-center justify-center rounded-lg text-sm ${
                aktiv ? 'bg-brand font-bold text-white' : t === h ? 'bg-orange-50 dark:bg-orange-950/40 font-semibold text-brand dark:text-orange-400' : 'text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-900'
              }`}
            >
              <span className="text-[11px] leading-none opacity-80">{wtKurz(t)}</span>
              <span className="leading-tight">{parseTag(t).getDate()}</span>
            </button>
          );
        })}
        <button aria-label="Nächste Woche" className="h-12 w-8 shrink-0 rounded-lg text-xl text-slate-500 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-900" onClick={() => setTag(plusTage(tag, 7))}>
          ›
        </button>
      </div>
    </div>
  );
}

/** Wischen nach links/rechts wechselt den Tag (Mo–Sa, Sonntag wird übersprungen). */
export function useWischTag(tag: string, setTag: (t: string) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: React.TouchEvent) => {
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (!start.current) return;
      const dx = e.changedTouches[0].clientX - start.current.x;
      const dy = e.changedTouches[0].clientY - start.current.y;
      start.current = null;
      if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.7) return;
      let t = plusTage(tag, dx < 0 ? 1 : -1);
      if (parseTag(t).getDay() === 0) t = plusTage(t, dx < 0 ? 1 : -1);
      setTag(t);
    },
  };
}

export function TagTitel({ tag }: { tag: string }) {
  return <div className="px-4 pt-3 pb-1 text-sm font-semibold text-slate-500 dark:text-slate-400">{tagLang(tag)}</div>;
}

/* ---------- Bottom-Sheet ---------- */

export function Sheet({ offen, onClose, titel, children, fuss }: { offen: boolean; onClose: () => void; titel: ReactNode; children: ReactNode; fuss?: ReactNode }) {
  useEffect(() => {
    if (!offen) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    const alt = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', esc);
      document.body.style.overflow = alt;
    };
  }, [offen, onClose]);
  if (!offen) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/50 dark:bg-black/60" onClick={onClose} />
      <div className="safe-bottom relative flex max-h-[90dvh] w-full max-w-xl flex-col rounded-t-2xl bg-white dark:bg-slate-800 shadow-2xl">
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-600" />
        <div className="flex items-start justify-between gap-2 px-4 pt-2 pb-3">
          <div className="min-w-0 flex-1 text-lg font-bold">{titel}</div>
          <button aria-label="Schließen" onClick={onClose} className="-mr-2 h-10 w-10 shrink-0 rounded-full text-2xl leading-none text-slate-500 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-900">
            ×
          </button>
        </div>
        <div className="overflow-y-auto px-4 pb-4">{children}</div>
        {fuss && <div className="border-t border-slate-200 dark:border-slate-700 px-4 py-3">{fuss}</div>}
      </div>
    </div>
  );
}

/* ---------- Formular-Bausteine ---------- */

export function Knopf({
  children,
  onClick,
  art = 'primaer',
  disabled,
  typ = 'button',
  klasse = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  art?: 'primaer' | 'sekundaer' | 'gefahr' | 'leise';
  disabled?: boolean;
  typ?: 'button' | 'submit';
  klasse?: string;
}) {
  const stil = {
    primaer: 'bg-brand text-white active:bg-brand-dark',
    sekundaer: 'bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 active:bg-slate-200 dark:active:bg-slate-700',
    gefahr: 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-400 active:bg-red-100 dark:active:bg-red-900/50',
    leise: 'text-brand dark:text-orange-400 active:bg-orange-50 dark:active:bg-orange-950/40',
  }[art];
  return (
    <button type={typ} disabled={disabled} onClick={onClick} className={`min-h-12 rounded-xl px-4 font-semibold disabled:opacity-50 ${stil} ${klasse}`}>
      {children}
    </button>
  );
}

export function Feld({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-600 dark:text-slate-300">{label}</span>
      {children}
    </label>
  );
}

export const inputKlasse = 'block min-h-12 w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 focus:border-brand focus:ring-2 focus:ring-orange-200 dark:focus:ring-orange-900 focus:outline-none';

export function Leer({ children }: { children: ReactNode }) {
  return <div className="px-6 py-12 text-center text-slate-500 dark:text-slate-400">{children}</div>;
}

export function Segment<T extends string>({ wert, optionen, onChange }: { wert: T; optionen: { wert: T; label: string }[]; onChange: (w: T) => void }) {
  return (
    <div className="mx-4 mb-2 flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1">
      {optionen.map((o) => (
        <button
          key={o.wert}
          onClick={() => onChange(o.wert)}
          className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${wert === o.wert ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow' : 'text-slate-500 dark:text-slate-400'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function mapsLink(adresse: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}`;
}
