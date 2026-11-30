# Session 29.11.2026 — „Zur Zeit vermietet“ und Warteliste

## Anlass
Das Venediger Chalet wird langfristig vermietet (Vertrag in der Hausverwaltung, Beginn 01.03.2027).
Wunsch Uli: Sobald der Mietvertrag unterschrieben ist, zeigt die Website das Chalet als
**„Zur Zeit vermietet“** — präsent und attraktiv, damit sich andere auf die **Warteliste** setzen lassen.
Zusätzlich: Interesse am Wald Chalet für längere Aufenthalte wecken (touristisch vermietbar), ohne es
schon als „Chalet auf Zeit“ zu schalten.

## Entscheidungen (Uli, 29.11.2026)
- In der Hausverwaltung wird das Haus wie die anderen Objekte als vermietet geführt (Mieter eingetragen).
- Website: „Zur Zeit vermietet“ **ohne Datum** (kein „wieder frei ab …“).
- Statt der Mietanfrage eine **Vormerkung** (Warteliste); Vormerkungen landen in der Hausverwaltung bei den Interessenten.
- Im Vormerk-Bereich auf das Wald Chalet hinweisen und das Interesse daran abfragen (Häkchen).
- Wald bleibt vorerst Urlaub über Belvilla. „Ohne Anmeldung bei der Gemeinde“ erst nach Klärung mit Gemeinde/
  Tourismusverband auf die Website — bis dahin neutral „als Ferienhaus auch für mehrere Wochen oder Monate“.

## Befund vorher
- `house_long_term.available_from` („Frei ab“) war das Einzige: kein Zustand „vermietet“, Formular blieb aktiv,
  keine Verbindung zum Mietvertrag.
- Hausverwaltung: „vermietet“ = `houses.rental_type = 'long_term'` + `tenant_info.tenant_name` (sonst „Leer stehend“,
  `lib/propertyIssues.ts`). Der Mieter wird beim Hochladen des unterschriebenen Vertrags automatisch eingetragen
  (Paket D2). Venediger: `long_term`, noch ohne Mieter (Vertrag 29.11.2026 als Entwurf).

## Änderungen

### Hausverwaltung — SQL 77 (`hausmanagement-selfhosted/supabase/SQL/77_warteliste_vermietet.sql`)
- Funktion `get_rented_houses()` (security definer, anon EXECUTE): nur Haus-IDs mit eingetragenem Mieter.
- `rental_inquiries.kind` (`inquiry` | `waitlist`, Standard `inquiry`), `rental_inquiries.interested_house_ids uuid[]`.
- `move_in` darf leer sein — **nur** bei `kind = 'waitlist'` (Check `rental_inquiries_move_in_check`).
- Lokal mit PostgreSQL 16 geprüft: zweimal hintereinander ausführbar; anon sieht nur IDs; Haus mit Mieter, aber
  `tourist`, gilt nicht als vermietet; Vormerkung ohne Einzug geht, Mietanfrage ohne Einzug und unbekannte `kind`
  werden abgewiesen.

### Website
| Datei | Änderung |
|---|---|
| `src/hooks/useRentedHouses.ts` (neu) | `externalSupabase.rpc("get_rented_houses")` → `istVermietet(haus)` über `external_house_id` |
| `src/components/LongTermWaitlist.tsx` (neu) | Abschnitt `#wohnen-auf-zeit` für vermietete Häuser: Hinweis, Angaben, 3 Schritte, Vormerk-Formular, „Lieber jetzt schon in die Berge?“; exportiert `Zeile` |
| `src/components/LongTermRental.tsx` | vermietet → `LongTermWaitlist`; neue Prop `onShowHouse`; `Zeile` jetzt aus `LongTermWaitlist.tsx` |
| `src/components/ChaletCards.tsx` | Abzeichen „Zur Zeit vermietet“ statt „Chalet auf Zeit“ |
| `src/pages/Index.tsx` | `zeigeHaus()` (Haus wählen, Vermietungsart passend, nach oben); `location.state.hausId` von `/chalets-auf-zeit` |
| `src/pages/ChaletsAufZeit.tsx` | `onShowHouse`: Chalet auf Zeit bleibt auf der Seite, sonst Startseite mit `state.hausId` |
| `src/i18n/locales/de.json`, `en.json` | `longTerm.waitlist.*`, `chalets.rented` |
| `docs/WEBSITE-MASTER.md` | 2.3, neuer Abschnitt 5h, offene Punkte 18–19, Änderungsprotokoll |

### Hausverwaltung — Code
| Datei | Änderung |
|---|---|
| `src/hooks/useRentalInquiries.ts` | Typen `kind`, `interested_house_ids`, `move_in` nullable, `istVormerkung()` |
| `src/components/Tenants/RentalInquiries.tsx` | Filter „Warteliste“, Abzeichen „Warteliste“, Zeile „Interesse auch an …“, Übersicht „Warteliste: n · Interesse auch am …: n“; bei Vormerkungen ohne Dauer/Anlass/Anmeldung |
| `src/components/Dashboard/RentalInquiryAlertBanner.tsx` | Vormerkungen als „Warteliste“, Einzug optional |
| `src/components/Tenants/RentalOfferDialog.tsx` | Einzug kann fehlen (kein Absturz bei Vormerkungen) |
| `src/lib/propertyIssues.ts`, `src/hooks/usePropertyStatus.ts` | Vormerkungen zählen nicht als Mietanfrage, eigene Zeile „Warteliste“ |
| `src/test/propertyIssues.test.ts` | Test Warteliste |
| `supabase/functions/rental-portal/index.ts` | E-Mail „Neue Vormerkung (Warteliste) – Haus“ mit „Interesse auch an“ |
| `docs/Konzept-Wohnen-auf-Zeit.md`, `docs/CODE-INDEX.md`, `supabase/SQL/README.md` | Doku |

## Prüfung
- Website: `npx vite build` ok; `tsc` **10 Fehler vorher / 10 nachher** (bekannte veraltete Typen, WEBSITE-MASTER 8).
- Hausverwaltung: `vite build` ok; `tsc` **166 vorher / 166 nachher**; `vitest propertyIssues` 12/12.
- Edge Function: Syntax mit esbuild geprüft (kein Deno im Sandbox).
- Oberfläche mit Chrome gegen nachgebildete Supabase-Antworten (Venediger vermietet, Wald Urlaub/Belvilla):
  Abschnitt PC und Handy (390 px), Vormerkung sendet `kind: "waitlist"`, `move_in: null`,
  `interested_house_ids: [Wald]`; Knopf „Wald Chalet ansehen“ auf `/chalets-auf-zeit` → Startseite mit Wald gewählt,
  Venediger-Karte mit Abzeichen; nicht vermietet → unveränderte Mietanfrage; keine JS-Fehler.
  **Nicht live getestet.**

## Reihenfolge beim Hochladen
1. Hausverwaltung: SQL 77 im SQL-Editor von `usblrulkcgucxtkhugck` ausführen.
2. Hausverwaltung: Code-Dateien in einem Commit hochladen; Edge Function `rental-portal` neu bereitstellen
   (ohne neue Bereitstellung kommt für Vormerkungen die bisherige Mail „Neue Mietanfrage“ mit „Einzug: –“).
3. Website: alle Website-Dateien in einem Commit hochladen.
4. Prüfen: Solange beim Venediger Chalet kein Mieter eingetragen ist, sieht die Website aus wie vorher.
   Nach dem Hochladen des unterschriebenen Vertrags: steinbockchalets.com/chalets-auf-zeit zeigt „Zur Zeit vermietet“.

## Offen
- ImmoScout24 / HousingAnywhere: Inserate nach der Vermietung von Hand deaktivieren (keine Anbindung).
- Gemeinde/Tourismusverband: Meldepflicht bei längeren touristischen Aufenthalten im Wald Chalet klären.
- Datenschutzerklärung um Vormerkungen ergänzen (WEBSITE-MASTER 9, Punkt 19).

## Nachtrag 30.11.2026: nur noch das schräge Banner

Uli: Beim Test stand „vermietet“ zweimal auf der Karte. Das schräge Banner bleibt, das zusätzliche Abzeichen fällt weg.
- `ChaletCards.tsx`: `langHinweis` (Titelbild-Karte) zeigt bei vermieteten Häusern nichts mehr, sonst wie bisher
  „Chalet auf Zeit“; in der großen Variante ebenso (Merkmal-Zeile). `BadgeCheck`-Import entfernt.
- `vermietetBanner` unverändert. tsc 10 = 10, vite build grün.

