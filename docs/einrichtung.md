# Einrichtung: Microsoft 365, SharePoint und GitHub Pages

Diese Anleitung führt einmalig durch alles, was die App zum Laufen braucht. Dauer: etwa 20–30 Minuten.

Ablauf: SharePoint-Site anlegen → App in Entra ID registrieren → GitHub Pages einrichten → Listen anlegen → Rechte vergeben.

---

## 1. SharePoint-Site anlegen

1. In SharePoint eine **Team-Website** anlegen, z. B. „Baustellenplanung“.
2. Die Adresse notieren, z. B. `https://firma.sharepoint.com/sites/Baustellenplanung` – das ist später `VITE_SITE_URL`.
3. Die Listen musst du **nicht** von Hand anlegen, das erledigt die App (Schritt 4).

## 2. App in Microsoft Entra ID registrieren

Im [Entra Admin Center](https://entra.microsoft.com) → **Identität → Anwendungen → App-Registrierungen → Neue Registrierung**:

| Feld | Wert |
|---|---|
| Name | BaustellenPlaner |
| Unterstützte Kontotypen | Nur Konten in diesem Organisationsverzeichnis |
| Umleitungs-URI | Plattform **Single-Page-Anwendung (SPA)**: `https://gesslert.github.io/BaustellenPlaner/` |

Danach:

1. **Authentifizierung** → weitere SPA-Umleitungs-URI für die lokale Entwicklung hinzufügen: `http://localhost:5173/`
   (beide Adressen **mit** abschließendem `/`).
2. **API-Berechtigungen → Berechtigung hinzufügen**, jeweils **Delegiert**:
   - Microsoft Graph: `User.Read`, `Sites.ReadWrite.All`
   - SharePoint: `AllSites.Read`
3. Auf der Übersichtsseite notieren:
   - **Anwendungs-ID (Client)** → `VITE_CLIENT_ID`
   - **Verzeichnis-ID (Mandant)** → `VITE_TENANT_ID`

> Für die App-Registrierung braucht man keine Admin-Rechte, solange das in der Firma nicht abgeschaltet ist.

### Wenn beim ersten Anmelden „Administratorgenehmigung erforderlich“ erscheint

Diese Berechtigungen brauchen laut Microsoft normalerweise keine Admin-Zustimmung. Viele Firmen erlauben Benutzern aber nicht, selbst zuzustimmen. Dann muss ein Admin einmalig bei der App-Registrierung unter **API-Berechtigungen** auf **„Administratorzustimmung für <Firma> erteilen“** klicken.

Textbaustein für die IT:

> Hallo, für unsere interne Einsatzplanung (Web-App „BaustellenPlaner“, App-ID `<VITE_CLIENT_ID>`) brauchen wir bitte die Administratorzustimmung für die **delegierten** Berechtigungen `User.Read`, `Sites.ReadWrite.All` (Microsoft Graph) und `AllSites.Read` (SharePoint). Die App läuft nur im Browser, hat kein eigenes Backend und arbeitet ausschließlich mit den Rechten des angemeldeten Benutzers auf der Site `<VITE_SITE_URL>`. Danke!

## 3. GitHub Pages einrichten

1. Repository: <https://github.com/gesslert/BaustellenPlaner>
2. **Settings → Pages → Build and deployment → Source: „GitHub Actions“**.
3. **Settings → Secrets and variables → Actions → Variables → New repository variable**:
   - `VITE_CLIENT_ID`
   - `VITE_TENANT_ID`
   - `VITE_SITE_URL`
4. Bei jedem Push auf `main` baut und veröffentlicht GitHub die App unter **<https://gesslert.github.io/BaustellenPlaner/>**.

> Ohne die drei Variablen wird eine **Demo-Version** veröffentlicht: Sie läuft ohne Anmeldung und speichert nur im jeweiligen Browser.

Die Client-ID, die Mandanten-ID und die Site-Adresse sind keine Geheimnisse, sie stehen ohnehin im ausgelieferten JavaScript. Den Zugriff schützen die Microsoft-Anmeldung und die SharePoint-Rechte.

## 4. Listen anlegen

1. Die App öffnen und mit einem Konto anmelden, das auf der Site **Besitzer** ist.
2. Die App meldet, dass die Listen fehlen → **„Listen anlegen“**.
3. Angelegt werden: `Mitarbeiter`, `Geraete`, `Baustellen`, `Einsaetze`.

Über **Mehr → Einrichtung** kannst du jederzeit prüfen und fehlende Spalten ergänzen lassen.

## 5. Rechte vergeben (Planer und Leser)

Die App liest die Rolle aus SharePoint:

| Rolle | SharePoint-Recht auf der Site | In der App |
|---|---|---|
| **Planer** (Bauleiter, Disponenten) | Bearbeiten (Mitglieder) | Plan, Stammdaten, Urlaub/Schule/Krank eintragen |
| **Leser** (Mitarbeiter) | Lesen (Besucher) | „Heute“ mit eigenem Einsatz, Baustellenübersicht |

Auf der Site → **Einstellungen → Websiteberechtigungen**: Planer zu den **Mitgliedern**, alle übrigen Mitarbeiter zu den **Besuchern** hinzufügen.

Damit ein Mitarbeiter unter „Heute“ seinen Einsatz sieht, muss in **Stammdaten → Personal** bei ihm die **E-Mail-Adresse seines Firmenkontos** stehen.

## 6. Auf dem Smartphone installieren

- **iPhone (Safari):** Seite öffnen → Teilen → „Zum Home-Bildschirm“.
- **Android (Chrome):** Seite öffnen → Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.

Die App zeigt danach auch ohne Netz den zuletzt geladenen Stand (nur lesen).

## Lokale Entwicklung

```powershell
copy .env.example .env.local   # Werte eintragen
npm install
npm run dev                    # http://localhost:5173/
```

Ohne `.env.local` startet die App im Demo-Modus. Den Demo-Modus erzwingst du mit `?demo` in der Adresse.
