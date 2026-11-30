# Session 30.11.2026 – Mietvertrag online unterschreiben (Angebotsseite)

Gegenstück Hausverwaltung: `hausmanagement-selfhosted/docs/Session-2026-11-30-Online-Unterschrift-Mietvertrag.md`
und `docs/Konzept-Wohnen-auf-Zeit.md` Paket F (SQL 79, Edge Function `rental-portal` v5).

## Reihenfolge (erst SQL, dann Code)
SQL 79 in der Hausverwaltung ausgeführt und `rental-portal` v5 deployt **vor** diesem Commit.
Ohne gesendeten Vertrag liefert `getContract` `{available:false}` → die Seite zeigt wie bisher
Selbstauskunft/Unterlagen (keine Änderung für andere Angebote).

## Dateien
| Datei | Was |
|---|---|
| `src/lib/rentalPortal.ts` (neu) | `portal()`, `putInChunks()`, `unterlageHochladen()` — aus `OfferApplication` herausgezogen, gemeinsam genutzt |
| `src/components/OfferApplication.tsx` | nutzt `lib/rentalPortal.ts` (Verhalten unverändert) |
| `src/components/OfferContractSign.tsx` (neu) | Schritt „Mietvertrag unterschreiben“ (Passkopie, Angaben, Vertrag, Häkchen, Unterschrift) |
| `src/components/SignaturePad.tsx` (neu) | Zeichenfeld 3:1, Texte über Props (i18n) |
| `src/pages/Angebot.tsx` | lädt `getContract` bei angenommenem Angebot; zeigt Unterschrift statt Selbstauskunft |
| `src/i18n/locales/de.json`, `en.json` | `offer.contract.*` |
| `docs/WEBSITE-MASTER.md` | Abschnitt 5f, Änderungsprotokoll |

## Prüfung
`npx tsc --noEmit -p tsconfig.app.json`: 10 Fehler vorher = 10 nachher (bekannte, siehe Abschnitt 8).
`npx vite build`: grün.

## Nachtrag: eigenständige Vertrags-Webapp
Uli: „eigene Webapp, damit man nicht in der Webseite arbeiten muss; Link öffnen → direkt in der Unterschrift“.
- `src/pages/Vertrag.tsx` (neu), Routen `/vertrag/:token` und `/contract/:token` in `App.tsx`, kein Installationshinweis dort.
- Reihenfolge in `OfferContractSign` geändert: Vertrag ansehen → Passkopie → Angaben → Häkchen + Unterschrift + Absenden
  (gilt auch auf der Angebotsseite).
- i18n `offer.contract.notReadyTitle/notReadyText/appIntro/signature`, Texte `stepRead/stepData/stepSign/intro` angepasst.
- tsc 10 = 10, vite build grün.
