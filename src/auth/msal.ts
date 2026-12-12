import { InteractionRequiredAuthError, PublicClientApplication, type AccountInfo } from '@azure/msal-browser';
import { config } from '../config';

export const GRAPH_SCOPES = ['User.Read', 'Sites.ReadWrite.All'];

export function spScopes(): string[] {
  return [`${new URL(config.siteUrl).origin}/AllSites.Read`];
}

let instanz: PublicClientApplication | null = null;

export function msal(): PublicClientApplication {
  if (!instanz) {
    instanz = new PublicClientApplication({
      auth: {
        clientId: config.clientId,
        authority: `https://login.microsoftonline.com/${config.tenantId || 'organizations'}`,
        // Muss exakt als Redirect-URI (Typ SPA) in der App-Registrierung eingetragen sein
        redirectUri: window.location.origin + import.meta.env.BASE_URL,
        postLogoutRedirectUri: window.location.origin + import.meta.env.BASE_URL,
      },
      cache: { cacheLocation: 'localStorage' },
    });
  }
  return instanz;
}

/** Vor dem ersten Rendern aufrufen: verarbeitet die Rückkehr vom Microsoft-Login. */
export async function initAuth(): Promise<AccountInfo | null> {
  const app = msal();
  await app.initialize();
  const result = await app.handleRedirectPromise();
  if (result?.account) app.setActiveAccount(result.account);
  const account = app.getActiveAccount() ?? app.getAllAccounts()[0] ?? null;
  if (account) app.setActiveAccount(account);
  return account;
}

export function anmelden(): Promise<void> {
  return msal().loginRedirect({ scopes: GRAPH_SCOPES, prompt: 'select_account' });
}

export function abmelden(): Promise<void> {
  return msal().logoutRedirect();
}

export async function token(scopes: string[]): Promise<string> {
  const app = msal();
  const account = app.getActiveAccount();
  if (!account) throw new Error('Nicht angemeldet');
  try {
    const r = await app.acquireTokenSilent({ scopes, account });
    return r.accessToken;
  } catch (e) {
    if (e instanceof InteractionRequiredAuthError) {
      await app.acquireTokenRedirect({ scopes, account });
    }
    throw e;
  }
}
