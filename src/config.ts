export const config = {
  clientId: (import.meta.env.VITE_CLIENT_ID as string | undefined)?.trim() ?? '',
  tenantId: (import.meta.env.VITE_TENANT_ID as string | undefined)?.trim() ?? '',
  siteUrl: ((import.meta.env.VITE_SITE_URL as string | undefined)?.trim() ?? '').replace(/\/+$/, ''),
};

export const istKonfiguriert = Boolean(config.clientId && config.siteUrl);

/** Demo-Modus: ohne Konfiguration oder per ?demo in der Adresse. Daten liegen nur im Browser. */
export const istDemo = !istKonfiguriert || new URLSearchParams(window.location.search).has('demo');
