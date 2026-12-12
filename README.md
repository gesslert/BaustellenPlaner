# BaustellenPlaner

Mobile Web-App (PWA): Mitarbeiter und Geräte werden **tageweise** den Baustellen zugeteilt, Urlaub, Schule und Krank werden pro Tag eingetragen.
Die Daten liegen in **SharePoint-Listen** im eigenen Microsoft 365, alle Benutzer arbeiten so auf demselben Stand.

- **Heute:** Jeder Mitarbeiter sieht am Handy seinen Einsatz für heute und die nächsten Tage, mit Adresse (Kartenlink), Kollegen und Geräten.
- **Plan** (Planer): Tagesansicht für Personal, Geräte und Baustellen. Antippen → Baustelle oder Urlaub/Schule/Krank wählen, auch für mehrere Tage am Stück. Warnung bei Doppelbelegung. Vorwoche kopieren.
- **Baustellen:** Wer und was ist an welchem Tag wo.
- **Stammdaten** (Planer): Personal, Geräte, Baustellen.
- Tagesplan als **PDF** (teilen per WhatsApp/Mail oder herunterladen).
- Hell- und Dunkelmodus (automatisch nach Gerät oder fest).
- Synchronisation alle 60 s und beim Zurückkehren in die App; offline bleibt der letzte Stand lesbar.

🌐 **App:** <https://gesslert.github.io/BaustellenPlaner/> (ohne eingetragene Microsoft-365-Variablen läuft dort die Demo)

➡️ **Einrichtung Schritt für Schritt: [docs/einrichtung.md](docs/einrichtung.md)**

## Technik

| Bereich | Umsetzung |
|---|---|
| Oberfläche | React, TypeScript, Vite, Tailwind CSS, `vite-plugin-pwa` |
| Anmeldung | Microsoft Entra ID über MSAL (SPA, PKCE) – kein eigenes Backend |
| Daten | Microsoft Graph → SharePoint-Listen; Delta-Abfragen für Änderungen; Konflikterkennung per eTag |
| Rollen | Bearbeitungsrecht auf der Liste `Einsaetze` = Planer (SharePoint-REST `EffectiveBasePermissions`) |
| Hosting | GitHub Pages über GitHub Actions (`.github/workflows/deploy.yml`) |

```
src/
  auth/msal.ts          Anmeldung und Tokens
  graph/client.ts       Graph-/SharePoint-Aufrufe (Retry bei Drosselung)
  graph/schema.ts       Listen- und Spaltendefinitionen, Feldzuordnung
  data/graphRepo.ts     SharePoint-Datenquelle (Sync, Einrichtung, Rollen)
  data/demoRepo.ts      Demo-Datenquelle (nur Browser)
  data/store.tsx        React-Anbindung, Schreibaktionen, Hinweise
  domain/               Datums- und Planungslogik (mit Tests)
  ui/                   Bausteine: Tagesleiste, Bottom-Sheet, Zuweisen
  views/                Heute, Plan, Baustellen, Stammdaten, Einrichtung, Mehr
```

## Befehle

```powershell
npm install
npm run dev      # Entwicklung, http://localhost:5173/ (ohne .env.local: Demo-Modus)
npm test         # Unit-Tests
npm run lint
npm run build    # Produktionsbuild nach dist/
npm run icons    # App-Icons neu erzeugen
```

## Datenmodell (SharePoint)

| Liste | Spalten |
|---|---|
| Mitarbeiter | Title (Name), Email, Kolonne, Qualifikation, Telefon, Aktiv |
| Geraete | Title (Bezeichnung), Typ, Kennzeichen, Aktiv |
| Baustellen | Title, Adresse, Bauleiter, Start, Ende (JJJJ-MM-TT), Status, Farbe |
| Einsaetze | Title (lesbar), Tag (JJJJ-MM-TT, indiziert), Art (Baustelle/Urlaub/Schule/Krank), Ressourcentyp, RessourceId, BaustelleId, Bemerkung |

Pro Ressource und Tag gibt es höchstens einen Eintrag in `Einsaetze`. Datumswerte stehen bewusst als Text in den Listen, damit es keine Zeitzonen-Verschiebungen gibt.
