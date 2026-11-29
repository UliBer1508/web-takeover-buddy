# Session 29.11.2026 — Kalender leer · Buchungsanfrage für das Wald Chalet

## 1. Kalender zeigte keine Buchungen

**Befund (Uli):** Das Wald Chalet ist gut gebucht, der Kalender auf steinbockchalets.com
zeigte im Dezember/Januar aber alles frei.

**Ursache:** nicht im Website-Code. Die View `public_availability` in der **Hausverwaltung**
(`usblrulkcgucxtkhugck`) lief mit `security_invoker = true`, also mit den Rechten des
Website-Besuchers (anon). Auf `bookings` gibt es nur die Policy `bookings_auth_all` für
`authenticated` → anon bekam **0 Zeilen**. Daten waren vorhanden (Wald: 10 bestätigte
Buchungen ab 27.12.2026).

**Behoben** in der Hausverwaltung, SQL `hausmanagement-selfhosted/supabase/SQL/78_public_availability_fuer_website.sql`
(ausgeführt 29.11.2026): View mit Eigentümerrechten, anon/authenticated nur `SELECT`
(vorher auch INSERT/UPDATE/DELETE — bei einer Eigentümer-View wäre das Schreibzugriff auf
`bookings` gewesen). `bookings` selbst bleibt für anon gesperrt (Gastdaten).
**Nicht zurückstellen**, auch wenn der Supabase-Advisor „Security Definer View“ meldet.

Website-Code unverändert. Geprüft als anon: 10 Wald-Buchungen kommen an.

## 2. Buchungsanfrage für das Wald Chalet

**Vorher:** Bei `houses.direct_booking = false` (Wald, Belvilla) ersetzte
`ExternalBookingInfo` das ganze Formular — man konnte Uli keine Anfrage schicken.

**Wunsch Uli:** Auch für das Wald Chalet soll man eine Buchungsanfrage senden können.

**Umsetzung (`src/components/BookingForm.tsx`):**
- Plattform-Haus: oben weiter der Belvilla-Hinweis (`ExternalBookingInfo`), **darunter das
  normale Anfrageformular** mit Überschrift „Direkt bei uns anfragen“ und Text „… melden uns
  mit Preis und Konditionen“ (i18n `booking.directRequestTitle`, `booking.directRequestDesc`, de/en).
- **Keine Preise** (Vorgabe „Kalender ja, Preise nein“ bleibt): keine Preisübersicht, keine
  Preisliste/Gebührenkarten; Unterzeile `booking.subtitle` entfällt.
- Gespeichert wird die Anfrage **ohne Betrag** (`calculatedPrice = null` → `total_price`,
  `price_per_night`, … in der Website-DB und `estimated_amount` in der Hausverwaltung leer).
- Ablauf sonst identisch zum Venediger Chalet: Insert in `booking_inquiries` der Website-DB
  und der Hausverwaltung (`house_id = external_house_id` = `a2b4d1f7-…`), Bearbeitung dort.
- Kein Sonderfall „Wald“ im Code — gilt für jedes Haus mit `direct_booking = false`.
- Menüknopf „Buchungsanfrage“ (`anfrageZiel.ts`) führte schon zu `#booking` — passt jetzt.

**Kein SQL nötig.**

**Prüfung:** `npx tsc --noEmit -p tsconfig.app.json` 10 Fehler vorher / 10 nachher (bekannt,
WEBSITE-MASTER 8); `npx vite build` erfolgreich.

**Geänderte Dateien:** `src/components/BookingForm.tsx`, `src/i18n/locales/de.json`,
`src/i18n/locales/en.json`, `docs/WEBSITE-MASTER.md` (5, 5b, 10), dieses Dokument.
