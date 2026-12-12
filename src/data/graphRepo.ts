import { del, get, set } from 'idb-keyval';
import { config } from '../config';
import { alleSeiten, graph, HttpError, sharepoint } from '../graph/client';
import { ausListItem, istGueltig, LIST_KEYS, LISTEN, type Felder } from '../graph/schema';
import type { Benutzer, ItemOf, ListKey, NeuOf, Rolle, Snapshot } from '../model/types';
import { EinrichtungFehlt, type ListenStatus, type Repo } from './repo';

interface ListItem {
  id: string;
  eTag?: string;
  fields?: Felder;
  deleted?: { state: string };
}

interface ListenStand {
  items: Record<string, ItemOf<ListKey>>;
  delta?: string;
}

interface SyncStand {
  siteUrl: string;
  listen: Partial<Record<ListKey, ListenStand>>;
}

const IDB_KEY = 'bp-graph-sync-v1';

export class GraphRepo implements Repo {
  art = 'graph' as const;
  private siteIdCache?: string;
  private listIdCache?: Partial<Record<ListKey, string>>;
  private sync: SyncStand = { siteUrl: config.siteUrl, listen: {} };
  private geladen = false;

  private async stateLaden() {
    if (this.geladen) return;
    this.geladen = true;
    const s = await get<SyncStand>(IDB_KEY);
    if (s && s.siteUrl === config.siteUrl) this.sync = s;
  }

  private async stateSichern() {
    await set(IDB_KEY, this.sync);
  }

  private async siteId(): Promise<string> {
    if (this.siteIdCache) return this.siteIdCache;
    const u = new URL(config.siteUrl);
    const pfad = u.pathname.replace(/\/+$/, '');
    const site = await graph<{ id: string }>(pfad ? `/sites/${u.host}:${pfad}` : `/sites/${u.host}`);
    this.siteIdCache = site.id;
    return site.id;
  }

  private async listIds(neu = false): Promise<Partial<Record<ListKey, string>>> {
    if (this.listIdCache && !neu) return this.listIdCache;
    const sid = await this.siteId();
    const { werte } = await alleSeiten<{ id: string; displayName: string; name: string }>(`/sites/${sid}/lists?$select=id,displayName,name`);
    const ids: Partial<Record<ListKey, string>> = {};
    for (const key of LIST_KEYS) {
      const name = LISTEN[key].displayName.toLowerCase();
      const l = werte.find((w) => w.displayName.toLowerCase() === name || w.name.toLowerCase() === name);
      if (l) ids[key] = l.id;
    }
    this.listIdCache = ids;
    return ids;
  }

  private async listPfad(key: ListKey): Promise<string> {
    const ids = await this.listIds();
    const id = ids[key];
    if (!id) throw new EinrichtungFehlt();
    return `/sites/${await this.siteId()}/lists/${id}`;
  }

  stand(): Snapshot {
    const liste = <K extends ListKey>(k: K) =>
      Object.values(this.sync.listen[k]?.items ?? {}).filter((i) => istGueltig(k, i as ItemOf<K>)) as Snapshot[K];
    return { mitarbeiter: liste('mitarbeiter'), geraete: liste('geraete'), baustellen: liste('baustellen'), einsaetze: liste('einsaetze') };
  }

  async laden(voll = false): Promise<Snapshot> {
    await this.stateLaden();
    const ids = await this.listIds(voll);
    if (LIST_KEYS.some((k) => !ids[k])) throw new EinrichtungFehlt();
    await Promise.all(LIST_KEYS.map((k) => this.listeLaden(k, voll)));
    await this.stateSichern();
    return this.stand();
  }

  private async listeLaden(key: ListKey, voll: boolean) {
    const pfad = await this.listPfad(key);
    const stand = this.sync.listen[key];
    if (!voll && stand?.delta) {
      try {
        await this.deltaAnwenden(key, pfad, stand);
        return;
      } catch (e) {
        if (!(e instanceof HttpError && (e.status === 410 || e.status === 400))) throw e;
        // Delta-Token abgelaufen → komplett neu laden
      }
    }
    // Zuerst den aktuellen Delta-Token holen, dann alles laden: so geht keine Änderung verloren.
    const { deltaLink } = await alleSeiten<ListItem>(`${pfad}/items/delta?token=latest`);
    const { werte } = await alleSeiten<ListItem>(`${pfad}/items?$expand=fields&$top=999`);
    const items: ListenStand['items'] = {};
    for (const w of werte) items[w.id] = ausListItem(key, w);
    this.sync.listen[key] = { items, delta: deltaLink };
  }

  private async deltaAnwenden(key: ListKey, pfad: string, stand: ListenStand) {
    const { werte, deltaLink } = await alleSeiten<ListItem>(stand.delta!);
    const nachladen: string[] = [];
    for (const w of werte) {
      if (w.deleted) delete stand.items[w.id];
      else if (w.fields) stand.items[w.id] = ausListItem(key, w);
      else nachladen.push(w.id);
    }
    // Delta liefert nicht immer die Spaltenwerte: geänderte Einträge gesammelt per $batch nachladen
    const eindeutig = [...new Set(nachladen)];
    for (let i = 0; i < eindeutig.length; i += 20) {
      const teil = eindeutig.slice(i, i + 20);
      const antwort = await graph<{ responses: { id: string; status: number; body: ListItem }[] }>('/$batch', {
        method: 'POST',
        body: JSON.stringify({ requests: teil.map((id) => ({ id, method: 'GET', url: `${pfad}/items/${id}?$expand=fields` })) }),
      });
      for (const r of antwort.responses) {
        if (r.status === 200) stand.items[r.id] = ausListItem(key, r.body);
        else if (r.status === 404) delete stand.items[r.id];
        else throw new HttpError(r.status, `Nachladen fehlgeschlagen (${r.status})`);
      }
    }
    if (deltaLink) stand.delta = deltaLink;
  }

  async speichern<K extends ListKey>(key: K, item: NeuOf<K>): Promise<ItemOf<K>> {
    const pfad = await this.listPfad(key);
    const { id, etag, ...daten } = item;
    const fields = LISTEN[key].zuFeldern(daten as never);
    let ergebnis: ItemOf<K>;
    if (id) {
      const r = await graph<Felder & { '@odata.etag'?: string }>(`${pfad}/items/${id}/fields`, {
        method: 'PATCH',
        headers: etag ? { 'If-Match': etag } : {},
        body: JSON.stringify(fields),
      });
      ergebnis = LISTEN[key].ausFeldern(id, { ...fields, ...r }, r['@odata.etag'] ?? etag) as ItemOf<K>;
    } else {
      const r = await graph<ListItem>(`${pfad}/items`, { method: 'POST', body: JSON.stringify({ fields }) });
      ergebnis = LISTEN[key].ausFeldern(r.id, { ...fields, ...(r.fields ?? {}) }, r.eTag) as ItemOf<K>;
    }
    const stand: ListenStand = (this.sync.listen[key] ??= { items: {} });
    stand.items[ergebnis.id] = ergebnis;
    await this.stateSichern();
    return ergebnis;
  }

  async loeschen(key: ListKey, item: { id: string; etag?: string }): Promise<void> {
    const pfad = await this.listPfad(key);
    try {
      await graph(`${pfad}/items/${item.id}`, { method: 'DELETE' });
    } catch (e) {
      if (!(e instanceof HttpError && e.status === 404)) throw e;
    }
    const st = this.sync.listen[key];
    if (st) delete st.items[item.id];
    await this.stateSichern();
  }

  async benutzer(): Promise<Benutzer> {
    const me = await graph<{ displayName: string; mail?: string; userPrincipalName: string }>('/me?$select=displayName,mail,userPrincipalName');
    return { name: me.displayName, email: me.mail || me.userPrincipalName };
  }

  async rolle(): Promise<Rolle> {
    const id = (await this.listIds())['einsaetze'];
    if (!id) return 'leser';
    try {
      const p = await sharepoint<{ Low: string | number; High: string | number }>(
        `${config.siteUrl}/_api/web/lists(guid'${id}')/EffectiveBasePermissions`,
      );
      // SPBasePermissions.EditListItems = 0x4 (Low-Teil)
      return (Number(p.Low) & 0x4) !== 0 ? 'planer' : 'leser';
    } catch {
      return 'leser';
    }
  }

  async einrichtungStatus(): Promise<ListenStatus[]> {
    const ids = await this.listIds(true);
    const sid = await this.siteId();
    return Promise.all(
      LIST_KEYS.map(async (key) => {
        const def = LISTEN[key];
        const id = ids[key];
        if (!id) return { key, name: def.displayName, vorhanden: false, fehlendeSpalten: def.spalten.map((s) => s.name) };
        const { werte } = await alleSeiten<{ name: string }>(`/sites/${sid}/lists/${id}/columns?$select=name`);
        const da = new Set(werte.map((w) => w.name));
        return { key, name: def.displayName, vorhanden: true, fehlendeSpalten: def.spalten.filter((s) => !da.has(s.name)).map((s) => s.name) };
      }),
    );
  }

  async einrichten(log: (zeile: string) => void): Promise<void> {
    const sid = await this.siteId();
    log(`Site gefunden: ${config.siteUrl}`);
    const status = await this.einrichtungStatus();
    for (const st of status) {
      const def = LISTEN[st.key];
      if (!st.vorhanden) {
        log(`Lege Liste „${def.displayName}“ an …`);
        await graph(`/sites/${sid}/lists`, {
          method: 'POST',
          body: JSON.stringify({ displayName: def.displayName, description: def.beschreibung, columns: def.spalten, list: { template: 'genericList' } }),
        });
        log(`✓ Liste „${def.displayName}“ angelegt`);
      } else if (st.fehlendeSpalten.length) {
        const id = (await this.listIds())[st.key]!;
        for (const name of st.fehlendeSpalten) {
          const spalte = def.spalten.find((s) => s.name === name)!;
          log(`Ergänze Spalte „${name}“ in „${def.displayName}“ …`);
          await graph(`/sites/${sid}/lists/${id}/columns`, { method: 'POST', body: JSON.stringify(spalte) });
        }
        log(`✓ „${def.displayName}“ aktualisiert`);
      } else {
        log(`✓ „${def.displayName}“ ist vollständig`);
      }
    }
    this.listIdCache = undefined;
    this.sync = { siteUrl: config.siteUrl, listen: {} };
    await del(IDB_KEY);
    log('Fertig. Die Daten werden jetzt geladen.');
  }
}
