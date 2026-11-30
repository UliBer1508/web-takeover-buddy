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

## Nachtrag 30.11.2026 (Mittag): Reihenfolge nach Probedurchgang mit Angi

Wunsch Uli: zuerst Daten eintragen, dann Pass hochladen, dann den ausgefüllten Vertrag sehen und freigeben;
die Einrichtung (Inventarliste) als Anlage nach der Unterschrift, weil sie mitten im Vertrag verwirrt.

- `src/components/OfferContractSign.tsx`: Reihenfolge 1. Angaben → 2. Passkopie → 3. ausgefüllten Vertrag prüfen →
  4. Energieausweis-Werte, Häkchen, Unterschrift, Absenden → Anlage Inventarliste (`<details>`, aufklappbar).
  Neu `vorstufeOk` (Pflichtfelder, gültige E-Mail, Passkopie); erst dann erscheint der Vertragstext, vorher Hinweis
  `readLocked` mit Link `readAnyway` (State `trotzdem`). `bereit` = `vorstufeOk` + Häkchen + Unterschrift.
  Energieausweis-Kasten steht jetzt direkt über dem Energie-Häkchen.
- i18n de/en `offer.contract`: `intro`, `stepRead`, `inventory` geändert; neu `readLocked`, `readAnyway`, `annexHint`.
- Keine Änderung an SQL, Edge Function oder PDF (dort ist die Inventarliste schon Anhang 2 nach den Unterschriften).
- Gilt auch auf der Angebotsseite `/angebot/<token>`.
- tsc 10 = 10, vite build grün.

## Nachtrag 30.11.2026 (13 Uhr): Vertrag vorab ansehen, Inventarliste nur bei Übergabe

Wunsch Uli: Der Mieter soll sich den Mietvertrag jederzeit ansehen können. Die Inventarliste wird erst bei der
Übergabe durchgegangen und unterschrieben; beim Mietvertrag reicht der Hinweis auf das Übergabeprotokoll.

- `OfferContractSign.tsx`: oben Knopf „Mietvertrag ansehen / ausblenden“ (State `vorab`) mit dem Vertragstext
  (Platzhalter gelb, bereits eingegebene Werte eingesetzt). Vertragskasten als `vertragsText()` für Vorab-Ansicht
  und Schritt 3. Link „Vertrag schon jetzt ansehen“ (`trotzdem`) entfällt.
- Inventarliste aus der Webapp entfernt; in Schritt 3 Hinweis `inventoryHandover`. `data.inventory` liefert die
  Edge Function weiter (ungenutzt).
- i18n de/en: neu `previewShow`, `previewHide`, `inventoryHandover`; geändert `readLocked`, `intro`; entfernt
  `readAnyway`, `annexHint`, `inventory`, `inventoryOther`.
- PDF unverändert: Vertrag enthält Anhang 1 (Übergabeprotokoll) und Anhang 2 (Inventarliste) zum Ausfüllen bei
  der Übergabe; `protokollPdf()` druckt beides separat für die Schlüsselübergabe.
- tsc 10 = 10, vite build grün.

