import { useEffect, useState } from 'react';

/** Farbschema: folgt standardmäßig dem Gerät, kann unter „Mehr“ fest eingestellt werden. */
export type Thema = 'system' | 'hell' | 'dunkel';

const KEY = 'bp-thema';
const FARBE_HELL = '#ea580c';
const FARBE_DUNKEL = '#0f172a';
const medien = () => window.matchMedia('(prefers-color-scheme: dark)');

export function gespeichertesThema(): Thema {
  const t = localStorage.getItem(KEY);
  return t === 'hell' || t === 'dunkel' ? t : 'system';
}

export function themaAnwenden(t: Thema = gespeichertesThema()) {
  const dunkel = t === 'dunkel' || (t === 'system' && medien().matches);
  document.documentElement.classList.toggle('dark', dunkel);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dunkel ? FARBE_DUNKEL : FARBE_HELL);
}

/** Einmal beim Start: Schema setzen und Systemwechsel (z. B. automatisch abends) mitverfolgen. */
export function themaBeobachten() {
  themaAnwenden();
  medien().addEventListener('change', () => themaAnwenden());
}

export function useThema(): [Thema, (t: Thema) => void] {
  const [thema, setThema] = useState<Thema>(gespeichertesThema);
  useEffect(() => {
    if (thema === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, thema);
    themaAnwenden(thema);
  }, [thema]);
  return [thema, setThema];
}
