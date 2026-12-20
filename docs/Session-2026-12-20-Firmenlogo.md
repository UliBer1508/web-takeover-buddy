# Session 20.12.2026 – Firmenlogo „Steinbock mit Blume“

**Anlass:** Uli: Das Firmenlogo (weißer Steinbock mit roter Blume) war nur noch in der Kopfzeile der
Hausverwaltung zu sehen. Mieter und Gäste sahen es nirgends; Website und Vertragsseite zeigten den alten braunen
Steinbock mit Haus.

## Änderungen
| Datei | Was |
|---|---|
| `public/steinbock-logo.png` (neu) | freigestelltes Logo, erzeugt aus `hausmanagement-selfhosted/src/assets/steinbock-logo.png` |
| `src/components/Navigation.tsx` | Logo links vor dem Schriftzug (h-10, ab md h-12) |
| `src/pages/Vertrag.tsx` | Kopfzeile: Logo statt `pwa-192x192.png` |
| `public/favicon.ico`, `apple-touch-icon.png`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png` | Logo auf Waldgrün #2F6B3A |

Keine SQL, keine neuen Abhängigkeiten. Gegenstück Hausverwaltung: Logo auf der Anmeldeseite und im Briefkopf von
Mietvertrag- und Nebenkosten-PDF (eigener PR).

## Prüfung
`npx tsc --noEmit -p tsconfig.app.json`: 14 Fehler vorher = nachher (alle in fremden Dateien), `npx vite build` grün.

## Nach dem Deploy
- steinbockchalets.com öffnen: Logo oben links in der Navigation, Favicon im Browser-Tab.
- Vertrags-Link öffnen: Logo in der Kopfzeile.
- Eine installierte Website-App übernimmt das neue Symbol erst nach Entfernen und neu Installieren.
