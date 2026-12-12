import { useState, type FormEvent, type ReactNode } from 'react';
import { BAUSTELLEN_STATUS, type Baustelle, type Geraet, type Mitarbeiter, type NeuOf } from '../model/types';
import { useAktion, useDaten } from '../data/store';
import { Feld, inputKlasse, Kopf, Knopf, Leer, Segment, Sheet } from '../ui/komponenten';

type Reiter = 'mitarbeiter' | 'geraete' | 'baustellen';
type StammItem = NeuOf<'mitarbeiter'> | NeuOf<'geraete'> | NeuOf<'baustellen'>;
interface Ziel {
  key: Reiter;
  item: StammItem;
}
const FARBEN = ['#2563eb', '#16a34a', '#9333ea', '#ca8a04', '#db2777', '#0891b2', '#dc2626', '#4f46e5', '#65a30d', '#ea580c', '#0f766e', '#475569'];

const LEER_M: NeuOf<'mitarbeiter'> = { name: '', email: '', kolonne: '', qualifikation: '', telefon: '', aktiv: true };
const LEER_G: NeuOf<'geraete'> = { name: '', typ: '', kennzeichen: '', aktiv: true };
const LEER_B: NeuOf<'baustellen'> = { name: '', adresse: '', bauleiter: '', start: '', ende: '', status: 'Aktiv', farbe: FARBEN[0] };

export function StammdatenView() {
  const { daten } = useDaten();
  const [reiter, setReiter] = useState<Reiter>('mitarbeiter');
  const [bearbeiten, setBearbeiten] = useState<Ziel | null>(null);

  const neu = () => {
    if (reiter === 'mitarbeiter') setBearbeiten({ key: 'mitarbeiter', item: { ...LEER_M } });
    else if (reiter === 'geraete') setBearbeiten({ key: 'geraete', item: { ...LEER_G } });
    else setBearbeiten({ key: 'baustellen', item: { ...LEER_B, farbe: FARBEN[daten.baustellen.length % FARBEN.length] } });
  };

  const zeile = (key: Reiter, item: StammItem, titel: string, unter: string, aktiv: boolean, vorne?: ReactNode) => (
    <li key={item.id}>
      <button onClick={() => setBearbeiten({ key, item })} className={`flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left active:bg-slate-50 dark:active:bg-slate-900/60 ${aktiv ? '' : 'opacity-50'}`}>
        {vorne}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{titel}</span>
          {unter && <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{unter}</span>}
        </span>
        {!aktiv && <span className="text-xs text-slate-500 dark:text-slate-400">inaktiv</span>}
        <span className="text-slate-300 dark:text-slate-600">›</span>
      </button>
    </li>
  );

  const sortiert = <T extends { name: string }>(l: T[]) => [...l].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  let inhalt: ReactNode;
  if (reiter === 'mitarbeiter') inhalt = sortiert(daten.mitarbeiter).map((m) => zeile('mitarbeiter', m, m.name, [m.kolonne, m.qualifikation, m.email].filter(Boolean).join(' · '), m.aktiv));
  else if (reiter === 'geraete') inhalt = sortiert(daten.geraete).map((g) => zeile('geraete', g, g.name, [g.typ, g.kennzeichen].filter(Boolean).join(' · '), g.aktiv));
  else
    inhalt = sortiert(daten.baustellen).map((b) =>
      zeile('baustellen', b, b.name, [b.status, b.adresse].filter(Boolean).join(' · '), b.status !== 'Abgeschlossen', <span className="h-8 w-2 shrink-0 rounded-full" style={{ backgroundColor: b.farbe }} />),
    );
  const anzahl = daten[reiter].length;

  return (
    <div>
      <Kopf
        titel="Stammdaten"
        rechts={
          <button onClick={neu} className="min-h-10 rounded-lg bg-brand px-3 text-sm font-semibold text-white active:bg-brand-dark">
            + Neu
          </button>
        }
        unter={
          <Segment<Reiter>
            wert={reiter}
            onChange={setReiter}
            optionen={[
              { wert: 'mitarbeiter', label: 'Personal' },
              { wert: 'geraete', label: 'Geräte' },
              { wert: 'baustellen', label: 'Baustellen' },
            ]}
          />
        }
      />
      {anzahl === 0 ? <Leer>Noch keine Einträge. Tippe auf „+ Neu“.</Leer> : <ul className="m-3 divide-y divide-slate-100 dark:divide-slate-700 overflow-hidden rounded-2xl bg-white dark:bg-slate-800 shadow-sm">{inhalt}</ul>}
      {bearbeiten && <Bearbeiten key={bearbeiten.item.id ?? 'neu'} ziel={bearbeiten} onClose={() => setBearbeiten(null)} />}
    </div>
  );
}

function Bearbeiten({ ziel, onClose }: { ziel: Ziel; onClose: () => void }) {
  const { ausfuehren, laeuft } = useAktion();
  const [item, setItem] = useState<StammItem>(ziel.item);
  const set = (feld: string, wert: unknown) => setItem((i) => ({ ...i, [feld]: wert }) as StammItem);
  const istNeu = !ziel.item.id;
  const titel = { mitarbeiter: 'Mitarbeiter', geraete: 'Gerät', baustellen: 'Baustelle' }[ziel.key];

  const speichern = async (ev: FormEvent) => {
    ev.preventDefault();
    const sauber = Object.fromEntries(Object.entries(item).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])) as StammItem;
    if (!(sauber as { name: string }).name) return;
    const ok = await ausfuehren((repo) => repo.speichern(ziel.key, sauber as never), istNeu ? `${titel} angelegt` : 'Gespeichert');
    if (ok) onClose();
  };

  const text = (feld: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Feld label={label}>
      <input className={inputKlasse} value={String((item as Record<string, unknown>)[feld] ?? '')} onChange={(e) => set(feld, e.target.value)} {...props} />
    </Feld>
  );

  return (
    <Sheet
      offen
      onClose={onClose}
      titel={istNeu ? `${titel} anlegen` : `${titel} bearbeiten`}
      fuss={
        <div className="grid grid-cols-2 gap-2">
          <Knopf art="sekundaer" onClick={onClose}>
            Abbrechen
          </Knopf>
          <Knopf disabled={laeuft} klasse="w-full" onClick={() => (document.getElementById('stammdaten-form') as HTMLFormElement | null)?.requestSubmit()}>
            {laeuft ? 'Speichere …' : 'Speichern'}
          </Knopf>
        </div>
      }
    >
      <form id="stammdaten-form" onSubmit={speichern} className="space-y-3">
        {ziel.key === 'mitarbeiter' && (
          <>
            {text('name', 'Name *', { required: true, autoFocus: istNeu })}
            {text('email', 'E-Mail (Firmenkonto, für „Mein Einsatz“)', { type: 'email', inputMode: 'email', autoCapitalize: 'off' })}
            {text('kolonne', 'Kolonne / Team')}
            {text('qualifikation', 'Qualifikation')}
            {text('telefon', 'Telefon', { type: 'tel', inputMode: 'tel' })}
            <Aktiv wert={(item as Mitarbeiter).aktiv} onChange={(v) => set('aktiv', v)} />
          </>
        )}
        {ziel.key === 'geraete' && (
          <>
            {text('name', 'Bezeichnung *', { required: true, autoFocus: istNeu })}
            {text('typ', 'Typ (z. B. Bagger, Fahrzeug)')}
            {text('kennzeichen', 'Kennzeichen / Inventarnr.')}
            <Aktiv wert={(item as Geraet).aktiv} onChange={(v) => set('aktiv', v)} />
          </>
        )}
        {ziel.key === 'baustellen' && (
          <>
            {text('name', 'Name *', { required: true, autoFocus: istNeu })}
            {text('adresse', 'Adresse')}
            {text('bauleiter', 'Bauleitung')}
            <div className="grid grid-cols-2 gap-2">
              {text('start', 'Beginn', { type: 'date' })}
              {text('ende', 'Ende', { type: 'date' })}
            </div>
            <Feld label="Status">
              <select className={inputKlasse} value={(item as Baustelle).status} onChange={(e) => set('status', e.target.value)}>
                {BAUSTELLEN_STATUS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Feld>
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-600 dark:text-slate-300">Farbe</span>
              <div className="flex flex-wrap gap-2">
                {FARBEN.map((f) => (
                  <button
                    type="button"
                    key={f}
                    aria-label={`Farbe ${f}`}
                    onClick={() => set('farbe', f)}
                    className={`h-11 w-11 rounded-full border-4 ${(item as Baustelle).farbe === f ? 'border-slate-900 dark:border-slate-100' : 'border-white dark:border-slate-800'}`}
                    style={{ backgroundColor: f }}
                  />
                ))}
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Abgeschlossene Baustellen und Baustellen außerhalb von Beginn/Ende erscheinen nicht mehr in der Planung.</p>
          </>
        )}
      </form>
    </Sheet>
  );
}

function Aktiv({ wert, onChange }: { wert: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 items-center gap-3 font-medium">
      <input type="checkbox" className="h-5 w-5 accent-orange-600" checked={wert} onChange={(e) => onChange(e.target.checked)} />
      Aktiv (in der Planung sichtbar)
    </label>
  );
}
