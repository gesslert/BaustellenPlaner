import { GRAPH_SCOPES, spScopes, token } from '../auth/msal';

export const GRAPH = 'https://graph.microsoft.com/v1.0';

export class HttpError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function anfrage(url: string, init: RequestInit, scopes: string[], accept: string): Promise<Response> {
  for (let versuch = 0; ; versuch++) {
    const t = await token(scopes);
    const res = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${t}`,
        Accept: accept,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
    });
    // Drosselung durch Microsoft: warten und erneut versuchen
    if ((res.status === 429 || res.status === 503 || res.status === 504) && versuch < 4) {
      const ra = Number(res.headers.get('Retry-After'));
      await warte(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 1000 * 2 ** versuch);
      continue;
    }
    if (!res.ok) {
      let msg = `${res.status} ${res.statusText}`;
      let code: string | undefined;
      try {
        const body = await res.json();
        code = body?.error?.code;
        msg = body?.error?.message?.value ?? body?.error?.message ?? body?.['odata.error']?.message?.value ?? msg;
      } catch {
        /* kein JSON */
      }
      throw new HttpError(res.status, msg, code);
    }
    return res;
  }
}

/** Aufruf von Microsoft Graph. `pfad` relativ zu /v1.0 oder eine vollständige URL (nextLink/deltaLink). */
export async function graph<T = unknown>(pfad: string, init: RequestInit = {}): Promise<T> {
  const url = pfad.startsWith('https://') ? pfad : GRAPH + pfad;
  const res = await anfrage(url, init, GRAPH_SCOPES, 'application/json');
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Aufruf der SharePoint-REST-API (nur lesend, für die Rechteprüfung). */
export async function sharepoint<T = unknown>(url: string): Promise<T> {
  const res = await anfrage(url, {}, spScopes(), 'application/json;odata=nometadata');
  return (await res.json()) as T;
}

interface Seite<T> {
  value: T[];
  '@odata.nextLink'?: string;
  '@odata.deltaLink'?: string;
}

/** Folgt allen nextLinks und liefert alle Einträge sowie ggf. den deltaLink. */
export async function alleSeiten<T>(pfad: string, init: RequestInit = {}): Promise<{ werte: T[]; deltaLink?: string }> {
  const werte: T[] = [];
  let url: string | undefined = pfad;
  let deltaLink: string | undefined;
  while (url) {
    const seite: Seite<T> = await graph<Seite<T>>(url, init);
    werte.push(...seite.value);
    deltaLink = seite['@odata.deltaLink'] ?? deltaLink;
    url = seite['@odata.nextLink'];
  }
  return { werte, deltaLink };
}
