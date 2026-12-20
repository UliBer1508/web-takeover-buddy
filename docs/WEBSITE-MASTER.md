# steinbockchalets.com — Master-Dokumentation der Website

> **Pflichtlektüre vor jeder Arbeit an der Website.** Wer (Mensch oder KI) an
> diesem Repo etwas ändert, eine Aussage über den Code trifft oder SQL
> schreibt, liest zuerst dieses Dokument und danach die Session-Dokumente in
> `docs/`. Grund: Am 18.09.2026 ging über eine Stunde verloren, weil nirgends
> stand, welche Datenbank die Website benutzt.
>
> **Stand:** 11.12.2026 · **Repo:** github.com/UliBer1508/web-takeover-buddy ·
> **Live:** https://steinbockchalets.com

**Lesereihenfolge**

1. Dieses Dokument (Überblick, Infrastruktur, Datenmodell, Regeln)
2. `docs/Session-2026-09-18-Datenbank-Umzug-und-zwei-Haeuser.md` (wie die
   eigene Datenbank entstand, Zwei-Häuser-Umbau)
3. `docs/Session-2026-09-19-Hausinhalte-aus-Datenbank.md` (Beschreibung,
   Highlights, Ausstattung nur noch aus der DB; Kennzahlen-Leiste)
3a. `docs/Session-2026-09-20-Ueber-uns.md` (Abschnitt „Über uns“)
3b. `docs/Session-2026-11-18-Wohnen-auf-Zeit.md` (Vermietungsart „Wohnen auf Zeit“, Schritt 1+2)
3c. `docs/Session-2026-11-18-Kalkulation-und-Angebot.md` (Wohnen auf Zeit, Schritt 3+4 — **überholt** durch 3d)
3d. `docs/Session-2026-11-18-Umzug-Hausverwaltung.md` (Anfragen, Kalkulation, Angebot laufen in der Hausverwaltung)
3e. `docs/Session-2026-11-18-Video-Rundgang.md` (Video-Rundgang aus den Galerie-Bildern)
3f. `docs/Session-2026-11-22-Suchmaschinen-und-Chalets-auf-Zeit.md` (Google/Bing, Seite `/chalets-auf-zeit`)
3g. `docs/Session-2026-11-29-Zur-Zeit-vermietet-Warteliste.md` („Zur Zeit vermietet“, Warteliste)
3h. `docs/Session-2026-11-29-Wald-Anfrage-und-Kalender.md` (Kalender leer → SQL 78 Hausverwaltung; Anfrage ohne Preise bei Plattform-Häusern)
3i. `docs/Session-2026-11-30-Bilder-verkleinern-Supabase-Traffic.md` (Bilder verkleinert, Vorschaubilder, Rundgang erst auf Klick — Supabase-Egress)
3j. `docs/Session-2026-12-11-Umschalter-und-Mietdauer.md` (Umschalter „Ferien im Chalet | Ihr eigenes Chalet“, keine Monatsangaben mehr)
4. Für das Gesamtsystem (Hausverwaltung, Max, Portale):
   `hausmanagement-selfhosted/docs/Steinbock-Chalets-Gesamtdokumentation-MASTER.md`
   sowie dort `PROJEKT-REGELN.md` und `ARBEITSWEISE-CLAUDE-LESSONS.md`.
   Die dortigen Arbeitsregeln (erst lesen, dann reden; echter Compiler-Lauf;
   Doku im selben Schritt pflegen) gelten hier genauso.

---

## 1. Überblick

Öffentliche Website von Steinbock Chalets mit zwei Häusern:

| Haus | `houses.name` | `houses.slug` | Ort | Kalender-ID in der Hausverwaltung (`external_house_id`) |
|---|---|---|---|---|
| Venediger | Venedigersiedlung Chalet | `haupthaus` | Neukirchen am Großvenediger | `f5b4588b-96cf-46f7-b84a-5f6750f7088e` |
| Wald | Wald Chalet | `wald-chalet` | Wald im Pinzgau | `a2b4d1f7-f396-40a5-b83f-174ccafa55fd` |

> Achtung: `supabase/migrations/20260918_zwei_haeuser.sql` legt Wald mit dem
> Slug `wald` an. Tatsächlich wurde Wald über das Admin-Panel mit dem Slug
> `wald-chalet` angelegt (Abfrage vom 18.09.2026). Im Code nie auf einen Slug
> oder Namen verlassen — immer über `houses.id`.

Beide Häuser werden **gleich dargestellt**, jedes mit **eigenen Daten** aus der
Datenbank. Gäste wählen oben ein Haus; alles darunter (Beschreibung,
Kennzahlen, Ausstattung, Galerie, Kalender, Anfrage) bezieht sich auf das
gewählte Haus.

Das Wald Chalet wird derzeit ausschließlich über Belvilla vermietet. Es wird
auf der Website erst dauerhaft freigeschaltet, wenn es nicht mehr allein über
Belvilla laufen soll (Schalter im Admin-Panel).

---

## 2. Infrastruktur

### 2.1 Hosting und Deploy

- **Vercel**, Projekt `web-takeover-buddy`, Framework Vite, Build
  `npm run build`, Ausgabe `dist`.
- **Jeder Commit auf `main` geht sofort live.** Es gibt keine Staging-Umgebung.
- Uli lädt Dateien über GitHub → *Add file → Upload files* hoch. **Zusammen
  gehörende Dateien immer in EINEM Commit hochladen**, sonst ist die Seite
  zwischen zwei Commits in einem halben Zustand.
- Wenn eine Änderung Datenbank-Spalten oder -Tabellen braucht: **zuerst das
  SQL ausführen, dann den Code hochladen.**
- **`vercel.json` (seit 22.11.2026, NICHT löschen):** leitet alle Pfade, für die es keine Datei gibt,
  auf `/index.html`. Ohne sie lieferte Vercel für jede Unterseite (`/galerie`, `/anfahrt`, `/region/…`)
  HTTP 404 — Browser zeigten die Seite trotzdem (React), aber Google indexierte nur die Startseite.
- **`public/BingSiteAuth.xml`** (seit 22.11.2026, NICHT löschen): Bestätigung für Bing Webmaster Tools
  (Microsoft-Konto Uli). `public/google9efc3aafe444fc31.html` = Bestätigung Google Search Console.
- Domain bei IONOS: `A @ → 216.198.79.1`, `CNAME www → Vercel`, `www` leitet
  per 308 auf die Hauptdomain um (Details: `docs/Session-2026-08-04-…`).

### 2.2 Umgebungsvariablen (Vercel → Settings → Environment Variables)

| Variable | Wert | Hinweis |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://wlmdjljyzdwvpqefwdmy.supabase.co` | maßgeblich |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | anon-Key des Projekts `wlmdjljyzdwvpqefwdmy` | öffentlich, landet im Browser |
| `VITE_SUPABASE_PROJECT_ID` | `wlmdjljyzdwvpqefwdmy` | wird im Code **nicht** gelesen |

- Die Werte sind in Vercel als *Secret* gespeichert und lassen sich dort nicht
  mehr anzeigen. Die tatsächlich benutzte Datenbank zeigt die Browser-Konsole
  auf steinbockchalets.com:
  ```js
  performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('supabase')).join('\n')
  ```
  Erwartet: `wlmdjljyzdwvpqefwdmy` (Website) und `usblrulkcgucxtkhugck`
  (Kalender/Anfragen der Hausverwaltung).
- `VITE_`-Variablen werden **beim Build** eingebaut. Nach einer Änderung in
  Vercel: *Deployments → Redeploy* (ohne Build-Cache). Neu laden reicht nicht.

### 2.3 Zwei Datenbanken — nicht verwechseln

| | Website-Datenbank | Hausverwaltung |
|---|---|---|
| Supabase-Ref | **`wlmdjljyzdwvpqefwdmy`** | `usblrulkcgucxtkhugck` |
| Projektname | `steinbockchalets-webseite` | `supabase-ferienhausmanagement2` |
| Supabase-Konto | **steinbockchalets@gmail.com** | uli.berresheim@hotmail.de (Organisation über Vercel Marketplace) |
| Organisation | „steinbockchalets webseite“ | über Vercel Marketplace verwaltet |
| Region | West EU (Irland) | Central EU (Frankfurt) |
| Tarif / Backups | Free, **keine Backups** | Free, **keine Backups** |
| Code-Zugriff | `src/integrations/supabase/client.ts` (`supabase`), über Vercel-Variablen | `src/integrations/external-supabase/client.ts` (`externalSupabase`), URL und anon-Key **fest im Code** |
| Was die Website dort tut | alles: Häuser, Texte, Bilder, Bewertungen, Aktionen, Anfragen, Login/Admin | **liest** Belegung (`public_availability`), **schreibt** Buchungsanfragen (`booking_inquiries`) und Mietanfragen/Vormerkungen (`rental_inquiries`), **ruft** `get_rental_offer`/`respond_rental_offer` (Angebotsseite), `get_rented_houses` (vermietete Häuser, 5h) und die Edge Function `rental-portal` (Selbstauskunft, Unterlagen-Upload) |
| SQL-Editor | https://supabase.com/dashboard/project/wlmdjljyzdwvpqefwdmy/sql/new | https://supabase.com/dashboard/project/usblrulkcgucxtkhugck/sql/new |

**Stillgelegt:** `xcohqbdgzprkixeycdhk` — die ursprüngliche Lovable-Cloud-
Datenbank. Kein Zugang (liegt in keiner Supabase-Organisation von Uli, das
Lovable-Projekt existiert nicht mehr). Sie wurde beim Umzug nicht angefasst und
wird nicht mehr benutzt. `supabase/config.toml` im Repo zeigt noch auf sie —
siehe offene Punkte.

---

## 3. Datenmodell der Website-Datenbank (`wlmdjljyzdwvpqefwdmy`)

Neun Tabellen aus dem Umzug plus `house_features` (neu am 18.09.2026).
Generierte Typen: `src/integrations/supabase/types.ts` — **veraltet**, kennt
`house_features` und die neuen `houses`-Spalten nicht (daher die
TypeScript-Warnungen, siehe Abschnitt 8).

### 3.1 `houses` — ein Datensatz je Haus

| Spalte | Bedeutung | gepflegt im Admin unter |
|---|---|---|
| `id` (uuid) | Primärschlüssel; Venediger hat historisch `00000000-0000-0000-0000-000000000001` | — |
| `name`, `slug` | Anzeigename, Kürzel | Texte & Daten |
| `location` | Ort (über der Beschreibung) | Texte & Daten |
| `short_description` | Kurztext auf der Hauskarte | Texte & Daten |
| `description` | Beschreibung; Leerzeile = neuer Absatz | Texte & Daten |
| `highlights` (text[]) | kurze Merkmale auf der Hauskarte (ChaletCards) | Texte & Daten |
| `bedrooms`, `bathrooms`, `square_meters` | Kennzahlen | Texte & Daten |
| `max_guests` | Maximalbelegung (Kennzahl + Anfrageformular) | Texte & Daten |
| `external_house_id` | ID des Hauses in der Hausverwaltung (Kalender + Anfragen) | Texte & Daten |
| `is_active` | für Gäste sichtbar | Schalter im Admin-Panel |
| `direct_booking` | Urlaub: direkt über die Website buchbar (seit 19.09.2026, Standard `true`) | Vermietung |
| `offer_short_term` | Vermietungsart **Urlaub** (kurzzeitig) angeboten (seit 18.11.2026, Standard `true`) | Vermietung |
| `offer_long_term` | Vermietungsart **Wohnen auf Zeit** angeboten (seit 18.11.2026, Standard `false`) | Vermietung |
| `sort_order` | Reihenfolge; bestimmt auch die Hausfarbe | Texte & Daten |
| `price_winter`, `price_summer`, `price_offseason`, `min_nights`, `cleaning_fee`, `service_fee`, `bed_linen_fee`, `tourist_tax`, `check_in_time`, `check_out_time` | Preise und Gebühren | Preise |

### 3.1a Zweisprachigkeit (seit 19.09.2026)

**Regel: Jeder Text, den Gäste sehen, gibt es auf Deutsch und Englisch.**
- Oberfläche (Knöpfe, Überschriften, Fehlermeldungen): `src/i18n/locales/de.json` + `en.json`,
  beide Dateien haben dieselben Schlüssel. Kein deutscher Text direkt im Code.
- Inhalte aus der DB: je Feld eine `_en`-Spalte bzw. `_de`/`_en`-Paar. Leeres Englisch →
  die englische Seite zeigt Deutsch (`lokal()` in `src/lib/sprache.ts`).

| Tabelle | zweisprachige Felder |
|---|---|
| `houses` | `description`/`description_en`, `short_description`/`short_description_en`, `highlights`/`highlights_en` |
| `house_features` | `title`/`title_en`, `description`/`description_en` |
| `house_directions` | alle Textfelder `_de`/`_en` (Adresse einsprachig) |
| `house_booking_info` | `title_de/_en`, `text_de/_en` |
| `gallery_images` | `title`/`title_en` |
| `promotions` | `description_de`/`description_en` |
| `reviews` | `text`/`text_en` |
| `categories`, `seasons` | feste Liste, Übersetzung über i18n `gallery.categories.*`/`gallery.seasons.*` |

Nicht übersetzt (Eigennamen): Hausname, Ort, Plattformnamen, Marke „Steinbock Chalets“.
Admin-Oberfläche ist nur Deutsch (nur Uli).

### 3.2 `house_features` — Highlights und Ausstattung je Haus

```
id uuid pk · house_id uuid → houses(id) on delete cascade
section text check in ('highlight','feature')
icon text default 'sparkles' · title text not null · description text
sort_order int default 0 · created_at timestamptz
Index (house_id, section, sort_order)
RLS: lesen für alle (anon, authenticated); schreiben nur is_admin()
```

- `section = 'highlight'`: die Kacheln unter der Hausbeschreibung (vier wirken am besten)
- `section = 'feature'`: die Karten im Abschnitt „Ausstattung & Highlights“
- `icon` ist ein Schlüssel aus `src/lib/featureIcons.ts` (z. B. `mountain`,
  `sauna`, `wifi`). Unbekannte Schlüssel werden als Sterne angezeigt. Neue
  Symbole nur dort ergänzen — die Datenbank muss dafür nicht geändert werden.
- Texte nur auf Deutsch; es gibt keine englischen Spalten. Die englische
  Seite zeigt dieselben deutschen Texte.

### 3.3 `house_directions` — Anfahrt je Haus (seit 19.09.2026)

```
house_id uuid pk → houses(id) on delete cascade
address · latitude numeric(9,6) · longitude numeric(9,6) · plus_code
warning_title_de/_en · warning_text_de/_en · steps_de/_en text[]
parking_de/_en · by_car_de/_en · airport_de/_en · train_station_de/_en
winter_de/_en · house_image_url · map_image_url · map_caption_de/_en · updated_at
RLS: lesen nur für sichtbare Häuser (exists houses.is_active); Admins lesen/schreiben alles
```

- Eine Zeile je Haus, gepflegt im Admin unter **„Anfahrt“** (`HouseDirectionsDialog.tsx`).
- Leeres englisches Feld → die englische Seite zeigt den deutschen Text.
- Leere Felder werden auf der Anfahrtsseite weggelassen. Ohne Koordinaten keine Maps-Knöpfe.
- Bilder werden in den Bucket `gallery` unter `anfahrt/` hochgeladen.
- Startwerte (SQL `20260919_anfahrt_je_haus.sql`): Venediger mit den bisherigen
  Angaben (erkannt über `external_house_id`), **Wald bewusst leer**.

### 3.4 `house_booking_info` — Hinweis „wird über Plattform vermietet“ (seit 19.09.2026)

```
house_id uuid pk → houses(id) on delete cascade
title_de/_en · text_de/_en · main_label · main_url
platforms jsonb  [{ "name": "...", "url": "..." | null }]   · updated_at
RLS: lesen nur für sichtbare Häuser; Admins lesen/schreiben alles
```

Wirkt nur, wenn `houses.direct_booking = false`. Gepflegt im Admin unter **„Vermietung“**
(`HouseBookingInfoDialog.tsx`), dort auch der Schalter.

### 3.4a `house_places` — „In der Nähe“ (seit 19.09.2026)

```
id uuid pk · house_id → houses(id) on delete cascade
category text  check in ('bakery','cafe','supermarket','doctor','hospital','pharmacy',
                         'restaurant','spa','ski_lift','bus_stop','fuel','ev_charging')
name text · latitude/longitude numeric(9,6) not null
note_de/_en · url · osm_id ('node/123', unique je Haus) · sort_order · created_at
RLS: lesen nur für sichtbare Häuser; Admins lesen/schreiben alles
```

- **Entfernung wird nicht gespeichert.** Die Website rechnet sie (Luftlinie, Haversine)
  aus den Hauskoordinaten in `house_directions.latitude/longitude` und den Koordinaten
  des Orts. Fehlen die Hauskoordinaten, gibt es keine Entfernung und keine Karte, nur die Liste.
- **Kategorien** sind eine feste Liste im Code (`src/lib/placeCategories.ts`: Symbol,
  Farbe, OSM-Suchfilter, Suchradius). Beschriftung de/en in i18n `nearby.categories.*`.
  Neue Kategorie = Eintrag dort + i18n + `check` in der Tabelle erweitern.
- Gepflegt im Admin unter **„Umgebung“** (`HousePlacesDialog.tsx`).

### 3.4b `ski_areas` — Skigebiete, gemeinsam für alle Häuser (seit 19.09.2026)

```
id · name · region_de/_en · description_de/_en · website_url · piste_map_url · image_url
elevation_min/max (m) · slopes_km · slopes_blue/red/black_km · lifts
season_de/_en (Text) · distance_km · drive_minutes (Anfahrt ab den Chalets)
facts_as_of (Stand) · facts_source (Quelle, nur Admin) · is_active · sort_order · updated_at
RLS: öffentlich nur is_active; Admins lesen/schreiben alles
```

- **Keine Zuordnung je Haus** (Entscheidung Uli: alle Häuser nutzen dieselben Skigebiete,
  Venediger–Wald ≈ 1,6 km Luftlinie). Eine Anfahrtsangabe gilt für alle Chalets.
- Pistenplan = **Link** auf die offizielle PDF/Seite der Bergbahn (kein Kopieren fremder
  Pläne — Urheberrecht). Bild = eigenes Foto, Upload nach Storage `gallery/skigebiete/`.

### 3.4c `about_us` — „Über uns“ / Gastgeber (seit 20.09.2026)

```
id boolean pk default true check(id)   -- genau eine Zeile
title_de/_en · text_de/_en (Absätze durch Leerzeile) · image_url · is_active · updated_at
RLS: öffentlich nur is_active; Admins lesen/schreiben alles
```

Gilt für die ganze Website (nicht je Haus). Kein Startinhalt. Ohne Text oder
ausgeschaltet fehlen Abschnitt, Menüpunkt und Footer-Link „Über uns“.

### 3.4d `house_long_term` — „Wohnen auf Zeit“ je Haus, OHNE Preise (seit 18.11.2026)

```
house_id uuid pk → houses(id) on delete cascade
min_months int not null default 6 · max_months int (leer = offen)
available_from date (leer = „nach Vereinbarung“; heute oder früher = „sofort“)
registration_required boolean default true   -- „Anmeldung bei der Gemeinde notwendig“
text_de/_en (Einleitung) · included_de/_en text[] („Inklusive“, ohne Beträge) · updated_at
RLS: lesen nur, wenn Haus sichtbar UND offer_long_term; Admins lesen/schreiben alles
```

**Grundsatz (Uli, 18.11.2026): Für Wohnen auf Zeit stehen keine Preise in öffentlich
lesbaren Tabellen.** Miete und Konditionen erhält ein Interessent erst nach der Besichtigung
als persönliches Angebot (Hausverwaltung, siehe 3.4e). `houses` ist öffentlich lesbar — deshalb
dürfen Langzeitpreise dort nie stehen.

### 3.4e Mietanfragen „Wohnen auf Zeit“ → Hausverwaltung (seit 18.11.2026)

Mietanfragen, interne Kalkulation und persönliche Angebote liegen in der **Hausverwaltung**
(`usblrulkcgucxtkhugck`, SQL `hausmanagement-selfhosted/supabase/SQL/72_mietinteressenten.sql`,
Doku dort `docs/Konzept-Wohnen-auf-Zeit.md`): Tabellen `rental_inquiries`, `rental_calculations`,
`rental_offers`. Gepflegt in der Hausverwaltung, Tab **Mieter → Interessenten**, Hinweis-Banner in
der Übersicht. Die Website **schreibt** nur die Anfrage (anon INSERT, `house_id` =
`houses.external_house_id`) und **liest** ein freigegebenes Angebot über `get_rental_offer(token)`.

Die kurzzeitig in der Website-DB angelegten Tabellen `long_term_inquiries`, `long_term_offers`,
`long_term_calculation` und ihre Funktionen werden mit `20261118c_…umzug_hausverwaltung.sql`
gelöscht.

### 3.4f `site_settings` — Einstellungen der ganzen Website (seit 18.11.2026)

```
id boolean pk default true check(id)  -- genau eine Zeile
show_mode_switch boolean default false  -- Umschalter „Ferien im Chalet | Ihr eigenes Chalet“ (bis 11.12.2026 „Urlaub | Chalets auf Zeit“) · updated_at
RLS: lesen für alle; schreiben nur Admins
```

### 3.5 Weitere Tabellen

| Tabelle | Inhalt |
|---|---|
| `gallery_images` | Bilder je Haus (`house_id`, `url`, `is_hero`, `category_id`, `season_id`, `sort_order`, `title`, `title_en`). Titelbild ist je Haus eindeutig. |
| `categories`, `seasons` | Galerie-Kategorien und Jahreszeiten |
| `reviews` | Gästebewertungen (`house_id`, `rating`, `is_visible`, …) |
| `promotions` | Aktionsbanner / Rabatte |
| `booking_inquiries`, `booking_statuses` | Anfragen, die über die Website eingehen (lokale Kopie) |
| `user_roles` | Admin-Rechte (`user_id`, `role = 'admin'`) |

**Storage:** öffentlicher Bucket `gallery` (lesen für alle, schreiben nur Admins).
Die Adressen in `gallery_images.url` zeigen auf `wlmdjljyzdwvpqefwdmy`.

**Bildgrößen (seit 30.11.2026, `src/lib/bilder.ts`):** Bilder werden nie mehr in
Originalgröße gespeichert. Der Browser rechnet beim Hochladen um:
`<name>__opt.webp` (längste Kante 2400 px — Titelbild, Lightbox, Video) und für die
Galerie zusätzlich `<name>__thumb.webp` (800 px — Galerie-Raster, Hauskarten,
Rundgang-Standbild). In der DB steht nur die `__opt`-Adresse, die Vorschau-Adresse
liefert `vorschauUrl()`. Ältere Adressen ohne `__opt` gelten als nicht umgerechnet und
werden unverändert angezeigt. Admin-Knopf **„Bilder verkleinern“** (Panel „Häuser auf der
Website“) rechnet den Altbestand in `gallery_images.url`, `about_us.image_url`,
`ski_areas.image_url`, `house_directions.house_image_url`/`map_image_url` um; Originale
bleiben im Bucket. Grund: Supabase-Free-Plan „Cached egress“ 5,5 GB/Monat überschritten
(Mail 30.11.2026, Fair Use ab 31.12.2026).

**Rechte (RLS):** Lesen öffentlich; Schreiben (insert/update/delete) nur, wenn
`public.is_admin()` wahr ist. Die Funktion prüft `user_roles`. In der alten
Lovable-Datenbank fehlte das INSERT-Recht für Admins — daran scheiterte das
Anlegen des Wald Chalets, und das war der Anlass für den Umzug.

**Login:** Supabase Auth im Projekt `wlmdjljyzdwvpqefwdmy`. Der Admin-Nutzer
wurde beim Umzug neu angelegt; das alte Login galt nur in der alten Datenbank.

---

## 4. Grundsatz: keine fest codierten Hausinhalte

**Vorgabe von Uli (19.09.2026):** Beschreibung, Highlights, Ausstattung und
Kennzahlen stehen **nicht im Code**. Alles liegt je Haus in der Datenbank und
wird von dort gelesen. Beide Häuser starten mit denselben Werten; Uli ändert sie
danach je Haus im Admin.

Folgen für den Code:

- Kein Rückfall auf feste Texte aus `src/i18n/locales/*.json`, wenn ein Haus
  keine Einträge hat. Fehlt etwas, wird der Block **weggelassen**, nicht mit
  Platzhaltern oder den Texten des anderen Hauses gefüllt.
- Keine Sonderbehandlung einzelner Häuser (nicht über ID, Name oder Slug).
- Keine erfundenen Werte (z. B. die frühere feste „4,9 ★“: Die Note wird jetzt
  aus den sichtbaren Bewertungen des Hauses berechnet; ohne Bewertungen
  entfällt sie).

Die alten Texte `about.description1/2`, `about.highlights.*` und
`features.items.*` in `de.json`/`en.json` werden im Code nicht mehr benutzt.
Sie bleiben vorerst als Quelle stehen (siehe offene Punkte).

**Verstöße, die noch fest im Code stehen** (werden Stück für Stück umgestellt,
siehe Abschnitt 9):
- `HouseSettingsDialog.tsx`: Vorschlagswerte, wenn ein Preisfeld leer ist
  (Reinigung 240, Winter 450, Sommer 380, Nebensaison 320)
- `pages/Index.tsx`: strukturierte Daten (JSON-LD) mit Adresse Venedigersiedlung 316
- Hero-Titel und SEO-Texte aus i18n (markenbezogen, nicht hausbezogen)

---

## 4a. Farben „Blattgrün“ (seit 18.11.2026)

Wunsch Uli: weg vom Holzbraun, helle Farben wie auf zwei Aquarell-Bildern (kalkweiße Häuser, frisches
Grün, blaue Pflastersteine). Mockup mit Variante A (gewählt) und B: claude.ai Design-Canvas
„Steinbock Chalets – neue Farben (Mockup)“.

**Alle Farben stehen zentral in `src/index.css` (`:root`)**, Tailwind liest sie über `tailwind.config.ts`.

| Rolle | Variable / Klasse | Farbe |
|---|---|---|
| Hintergrund | `--background` | Kalkweiß #F6F3EA |
| Text | `--foreground` | Tusche #2A2E2B |
| Knöpfe, Rahmen, Links | `--primary` (`bg-primary`) | Waldgrün #2F6B3A |
| Kacheln, Flächen | `--secondary` | Zartgrün #EAF2DD |
| Akzent (Ortszeile, Punkte) | `--accent` | Steinblau #3C6E8F |
| Fußzeile | `--footer` (`bg-footer`, neu) | Pflaster-Dunkelblau #24445C |
| Kennzahlen-Leiste | `--band` (`bg-band`, neu) | #3F7F2E |
| Symbole | `--leaf` (`bg-leaf`/`text-leaf`, neu) | Blattgrün #5E9E3A |
| sparsamer Hinweis | `--brick` (`text-brick`, neu) | Ziegelrot #B5532F |
| Hausfarben (Karten, Kalender) | `lib/houseColors.ts` | Waldgrün, Steinblau, Ziegelrot, Violett |

`--wood`/`--wood-light` behalten ihren Namen (Klassen `wood`), zeigen aber Grün. Fest im Code geänderte
Stellen: `Gallery.tsx` (Knopf), `VirtualTour.tsx`/`TourVideoDialog.tsx` (dunkler Rahmen), `lib/tour.ts`
(Schrift- und Hintergrundfarben im Video), `index.html` (theme-color), `vite.config.ts` (PWA-Manifest).
Titelbild: Schleier etwas heller (`Hero.tsx`). Weißer Text auf Grün/Blau erfüllt den Kontrast 4,5:1.
Bewusst nicht geändert: Farben der Orts-Kategorien (`placeCategories.ts`) und Pistenfarben (`SkiAreas.tsx`),
Warnhinweise im Admin (amber).

### 4b. Firmenlogo „Steinbock mit Blume“ (seit 20.12.2026)

| Datei | Verwendung |
|---|---|
| `public/steinbock-logo.png` | freigestellt (transparent, 240 px hoch) – Navigation links vor „Steinbock Chalets“, Kopfzeile der Vertrags-Webapp `/vertrag/<token>` |
| `public/favicon.ico`, `apple-touch-icon.png`, `pwa-192x192.png`, `pwa-512x512.png` | Logo auf Waldgrün #2F6B3A (theme_color); `pwa-512x512.png` ist auch Link-Vorschau (`og:image`) |
| `public/pwa-maskable-512x512.png` | wie oben, Logo kleiner (Sicherheitszone für runde Symbole) |

Quelle: `hausmanagement-selfhosted/src/assets/steinbock-logo.png` (dieselbe Datei wie in der Kopfzeile der
Hausverwaltung). Der frühere braune Steinbock mit Haus ist ersetzt. Bereits installierte Website-Apps zeigen
das neue Symbol erst nach Entfernen und neu Installieren.

---

## 5. Aufbau der Startseite (`src/pages/Index.tsx`)

Reihenfolge von oben nach unten und woher die Daten kommen:

| Abschnitt | Komponente | Daten |
|---|---|---|
| Navigation | `Navigation.tsx` | — |
| Titelbild mit Hauskarten | `Hero.tsx` + `ChaletCards.tsx` | Bild = Titelbild des **gewählten** Hauses (`gallery_images.is_hero`, sonst erstes Bild); Karten aus `houses`, gewählte Karte mit Rahmen in Hausfarbe. Klick auf Karte = Haus wählen, **kein Sprung nach unten** (Gast sieht zuerst das Titelbild); Pfeil nur auf den nicht gewählten Karten |
| Admin-Panel (nur für Admins) | `AdminHousesPanel.tsx` | `houses` (alle, auch ausgeblendete), `house_features` (Zähler) |
| Haus-Umschalter | `HouseSelector.tsx` | `houses` (aktive) — **nur auf `/galerie`** (dort gibt es kein Titelbild). Auf der Startseite entfernt (Uli, 19.09.2026): gewechselt wird über die Karten im Titelbild |
| Über das Haus | `About.tsx` | `houses.location/name/description`, `house_features` (highlight) |
| Kennzahlen-Leiste | `Stats.tsx` | `houses.bedrooms/max_guests/square_meters`, Durchschnitt aus `reviews` des Hauses |
| Ausstattung | `Features.tsx` | `house_features` (feature) |
| In der Nähe | `NearbyPlaces.tsx` | `house_places` des Hauses, Mittelpunkt aus `house_directions`; fehlt ganz, wenn keine Orte eingetragen sind |
| Skigebiete | `SkiAreas.tsx` | `ski_areas` (für alle Häuser gleich); fehlt, wenn keines aktiv ist |
| Bewertungen | `Testimonials.tsx` | `reviews` (**alle Häuser, ohne Hausfilter**) |
| Rundgang (`#rundgang`, seit 18.11.2026) | `VirtualTour.tsx` | `gallery_images` + `categories` des Hauses (5g); fehlt bei weniger als 3 Bildern |
| Galerie | `Gallery.tsx` | `gallery_images` des Hauses |
| Verfügbarkeit | `AvailabilityCalendar.tsx` | **Hausverwaltung**: View `public_availability`, gefiltert über `external_house_id` aller aktiven Häuser |
| Anfrage | `BookingForm.tsx` | `houses`, `booking_statuses`, `promotions`; schreibt `booking_inquiries` in **beide** Datenbanken |
| Über uns (außerhalb des Hausbereichs, vor dem Footer) | `AboutUs.tsx` | `about_us`; fehlt ohne Text/ausgeschaltet |
| Footer | `Footer.tsx` | Link „Über uns“ nur wenn `about_us` Inhalt hat |

**Hausauswahl:** `useHouseSelection()` (`src/hooks/useHouseSelection.ts`) lädt
die aktiven Häuser (Query-Key `houses-active`), wählt standardmäßig das erste
und springt zurück, wenn ein gewähltes Haus ausgeschaltet wird. Die Farbe je
Haus kommt aus `src/lib/houseColors.ts` (nach Position, nicht aus der DB).

**Hausinhalte:** `useHouseFeatures(houseId)` (`src/hooks/useHouseFeatures.ts`)
lädt alle `house_features` eines Hauses in einer Abfrage (Query-Key
`["house-features", houseId]`) und teilt sie in `highlights` und `features`.

**Buchungsanfrage (Datenfluss):**
1. Insert in `booking_inquiries` der Website-DB (mit Preisaufschlüsselung).
2. Insert in `booking_inquiries` der **Hausverwaltung** mit
   `house_id = external_house_id`. Dort läuft die weitere Bearbeitung (Max,
   Annahme/Ablehnung).
3. Scheitert Schritt 2 oder fehlt `external_house_id`, bekommt der Gast den
   Hinweis, sich bei ausbleibender Antwort per E-Mail zu melden.

**Kalender:** eine Abfrage für alle Häuser mit `external_house_id`. Angezeigt
wird die Belegung aller Häuser; gebucht wird das gewählte. Aktualisierung alle
5 Minuten. Ein aktives Haus **ohne** `external_house_id` zeigt einen leeren
Kalender — jeder Zeitraum wirkt frei (das Admin-Panel warnt davor).
Die Belegung kommt aus der View `public_availability` der Hausverwaltung. Sie **muss** mit
Eigentümerrechten laufen (`security_invoker = false`, dort SQL 78) — sonst sieht die Website
(anon) keine Buchungen und der Kalender ist leer (so geschehen bis 29.11.2026).

---

## 5a. Anfahrt je Haus (seit 19.09.2026)

**Ablauf (Entscheidung Uli, 19.09.2026 — „Mischform“):**

| Adresse | Inhalt |
|---|---|
| `/anfahrt/<slug>` (engl. `/directions/<slug>`) | Anfahrt eines Hauses. **Das ist der Link, den Uli Gästen nach der Buchung schickt** (Booking, Airbnb, Belvilla). Oben Hausname + Ort, darunter Umschalter zu den anderen sichtbaren Häusern. |
| `/anfahrt` (engl. `/directions`) | Auswahl der sichtbaren Häuser |
| Menü/Footer „Anfahrt“ | → `/anfahrt` (Auswahl) |
| Hausbereich der Startseite („Über das Haus“) | Link „Anfahrt“ → `/anfahrt/<slug>` des gewählten Hauses |

- Der `slug` kommt aus `houses.slug` (Admin → Texte & Daten). **Wird der Slug geändert,
  ändert sich der Gäste-Link** — bereits verschickte Links funktionieren dann nicht mehr.
- Im Admin je Haus: Knopf **„Gäste-Link“** kopiert `https://steinbockchalets.com/anfahrt/<slug>`.
- Ein auf der Website ausgeblendetes Haus hat keine Anfahrtsseite (Vorgabe: keine Infos
  über ausgeblendete Häuser).
- Code: `pages/Anfahrt.tsx`, `hooks/useHouseDirections.ts`, `components/HouseDirectionsDialog.tsx`,
  Routen in `App.tsx`. Im Code stehen nur Oberflächen-Beschriftungen (i18n `directions.*`).

## 5b. Vermietung über Plattform (seit 19.09.2026)

Je Haus zwei Schalter: **sichtbar** (`is_active`) und **direkt buchbar** (`direct_booking`).
Ist „direkt buchbar“ aus (Wald Chalet, vermietet über Belvilla, Objekt 100015656):

| Bereich | Verhalten |
|---|---|
| Kalender | **wird angezeigt** (Belegung aus der Hausverwaltung) |
| „ab … €“ auf der Hauskarte | ausgeblendet (`abPreis()` liefert `null`) |
| Plattform-Hinweis | `ExternalBookingInfo.tsx` **über** dem Anfrageformular |
| Anfrageformular | **wird angezeigt** (seit 29.11.2026), Überschrift „Direkt bei uns anfragen“ (`booking.directRequestTitle/Desc`); **ohne** Preisübersicht, Preisliste und Gebühren; die Anfrage wird **ohne Betrag** gespeichert (`estimated_amount`/`total_price` leer) und geht wie beim Venediger Chalet in beide `booking_inquiries` |
| Inhalt des Hinweises | `house_booking_info`: Überschrift, Text (de/en), Knopf, Plattformliste |

- Kein Sonderfall „Wald“ im Code — Venediger steht auf `direct_booking = true`.
- Startwerte (SQL `20260919_vermietung_ueber_plattform.sql`): Wald `direct_booking = false`,
  Knopf „Belvilla“ → belvilla.de/at/100015656, 25 Plattformen laut Belvilla-Partnerseite;
  Links nur bei gesicherter Zuordnung: Belvilla, Vrbo (8842832ha), Traum-Ferienwohnungen (240927).
- Recherche 19.09.2026: Airbnb-Inserat nicht gefunden; Booking.com vermutlich als
  „Chalet Trattenbach“ (nur über Weiterverkäufer belegt).

## 5c. In der Nähe (seit 19.09.2026)

Vorbild: Umgebungskarte bei Belvilla. Entscheidung Uli: OpenStreetMap, Kategorien wie
Belvilla, Platz im Hausbereich unter „Ausstattung“; Skigebiete folgen als eigener Abschnitt.

**Website (`NearbyPlaces.tsx`, Abschnitt `#nearby`):**
- Links Kategorien mit Häkchen — nur Kategorien, zu denen es Orte gibt; Standard: alle an.
- Rechts Liste der Orte, nach Entfernung sortiert (Name, ggf. Link, Kategorie, Hinweis de/en, Entfernung).
- Knopf **„Karte anzeigen“**: erst dann wird Leaflet nachgeladen und die Kartenkacheln
  kommen von `tile.openstreetmap.org` (Namensnennung eingeblendet). **Ohne Klick keine
  Verbindung zu OSM** — daher kein Cookie-/Einwilligungsbanner nötig; Hinweis unter dem Knopf
  und Abschnitt „Karte (OpenStreetMap)“ in der Datenschutzerklärung (`legal.privacy.mapTitle/mapText`).
- Marker: Haus (dunkel, Haus-Symbol) + je Ort ein farbiger Kreis mit Kategoriesymbol.
- Kein Ort eingetragen → Abschnitt fehlt (Grundsatz: fehlende Werte = Block weglassen).

**Admin „Umgebung“ (`HousePlacesDialog.tsx`):**
1. **„Vorschläge laden“** fragt die Overpass-API (`overpass-api.de`) **aus dem Browser des
   Admins** ab — rund um die Hauskoordinaten, je Kategorie mit eigenem Radius
   (z. B. Bus 2 km, Krankenhaus 45 km). Nur Einträge mit Namen; gleicher Name + Kategorie
   innerhalb 200 m nur einmal (Bushaltestelle je Fahrtrichtung). Bereits übernommene
   `osm_id` werden nicht erneut vorgeschlagen.
   (Aus der Claude-Sandbox sind OSM/Overpass gesperrt — deshalb im Browser.)
2. Vorschläge ankreuzen → „übernehmen“ → erscheinen als Zeilen.
3. Zeilen frei bearbeiten oder von Hand ergänzen (Kategorie, Name, Breite, Länge,
   Hinweis de/en, Link). Koordinaten z. B. aus Google Maps (Rechtsklick → Koordinaten).
4. **Speichern** löscht alle Orte des Hauses und schreibt die Liste neu.

Voraussetzung: Hauskoordinaten in „Anfahrt“ eingetragen (sonst kein „Vorschläge laden“).

**Bibliothek:** `leaflet@1.9.4` (+ `@types/leaflet`), dynamisch importiert — landet in
einem eigenen Bundle-Teil, die Startseite lädt es nicht mit.

## 5d. Skigebiete (seit 19.09.2026)

Website (`SkiAreas.tsx`, Abschnitt `#skigebiete`, nach „In der Nähe“): **Liste**
(Wunsch Uli 19.09.2026, statt großer Karten wie bei Belvilla). Je Zeile: Name + Orte
(ggf. kleines eigenes Foto), Pisten gesamt, Lifte, Höhenlage von–bis, Anfahrt (km · ca. Min.),
Knopf **„Pistenplan“** → offizieller Plan in neuem Tab. Klick auf den Namen klappt Details auf:
Beschreibung, Balken leicht/mittel/schwer, Saison, „Stand … · Angaben ohne Gewähr“, Website.
Am PC Tabellenkopf; fehlt ein Wert, steht „–“. Auf dem Handy Beschriftung über dem Wert,
fehlende Werte entfallen.

Admin: Knopf **„Skigebiete“** oben im Panel „Häuser auf der Website“ → `SkiAreasDialog.tsx`
(Liste links mit Reihenfolge, Formular rechts, Schalter „anzeigen“, Bild-Upload, Quelle).

**Startwerte (Recherche 19.09.2026, SQL `20260919_skigebiete.sql`):** Vorrang Bergbahn-Zahlen,
sonst Tourismusverband; Quelle je Gebiet in `facts_source`. Unsichere Werte leer gelassen:
Wildkogel Höhen + schwarze km + Pistenplan-Link, KitzSki/Kitzsteinhorn/Zillertal Arena/Zillertal 3000
Aufteilung nach Schwierigkeit, Saalbach Höhen, KitzSki Saison. Belvilla „Zillertal Arena 52 km“
ist falsch (offiziell 150 km, 52 Lifte). Anfahrt km/min sind **Schätzungen** ab Neukirchen.

## 5e. „Über uns“ (seit 20.09.2026)

**Befund (Uli, 20.09.2026):** Menüpunkt „Über uns“ sprang zu `#about` — das ist die
**Hausbeschreibung** („Über das Haus“, `About.tsx`). Einen Abschnitt über die Gastgeber gab es nicht.
Footer-Link „Über uns“ ebenso.

**Entscheidung Uli:** echtes „Über uns“ bauen. Menü (`Navigation.tsx`) und Footer zeigen jetzt auf
`#ueber-uns` (`AboutUs.tsx`) und erscheinen nur, wenn `about_us` aktiv ist und Text hat.
Überschrift: eigene aus der DB, sonst i18n `navigation.about` („Über uns“/„About us“).
Mit Foto: Bild links, Text rechts; ohne Foto: Text zentriert. `#about` bleibt die Hausbeschreibung.

## 5f. Wohnen auf Zeit (seit 18.11.2026)

Anlass: Venedigersiedlung 316 darf nicht mehr kurzzeitig touristisch vermietet werden. Zweite
Vermietungsart „Wohnen auf Zeit“ (möbliert, ab 6 Monaten, Anmeldung bei der Gemeinde), je Haus
wählbar, frei kombinierbar mit „Urlaub“. Vorbild Ablauf: Mr. Lodge (München).

**Name auf der Website (Uli, 18.11.2026): „Chalets auf Zeit“** (Umschalter, Überschrift, Titelbild-Unterzeile;
auf der einzelnen Hauskarte und im Video „Chalet auf Zeit“; englisch „Long-stay chalets“). Gemeint sind
Bergchalets für längere Zeit, Dauer offen (ab Mindestdauer), nicht „Wohnen auf Zeit“ wie in der Stadt.
Intern (Code, Tabellen, Hausverwaltung) heißt es weiter „Wohnen auf Zeit“ / `long_term`.
Hinweis bleibt neutral „Anmeldung bei der Gemeinde notwendig“.

**Umschalter (Uli, 11.12.2026): „Ferien im Chalet | Ihr eigenes Chalet“** (engl. „Holiday stay | Your own chalet“,
i18n `modeSwitch.short/long`). Grund: Beides ist Urlaub — links ist man Feriengast (touristisch, wochenweise, auch über
Monate; Wald), rechts mietet man das ganze Haus als eigenes Urlaubschalet (Venediger). „Urlaub | Chalets auf Zeit“
unterschied das nicht. „Chalets auf Zeit“ bleibt Marke für Überschrift, Menü und Seite `/chalets-auf-zeit`.
**Keine Monatsangaben auf der Website** (Uli, 11.12.2026): Die Dauer hängt davon ab, wie vermietet werden kann, und wird
im Gespräch/Vertrag geklärt. Mietdauer zeigt nur „längerfristig“ (`longTerm.durationLong`); `house_long_term.min_months/
max_months` bleiben als interne Notiz im Admin, werden aber nirgends angezeigt.

**Welche Bereiche ein Haus zeigt**

| Umschalter (`site_settings.show_mode_switch`) | Hauskarten im Titelbild | Hausbereich |
|---|---|---|
| aus (Standard) | alle Häuser; Karte zeigt „ab … €“ (nur bei Urlaub + direkt buchbar) und ggf. „Wohnen auf Zeit“ | Urlaub an → Kalender + Anfrage/Plattform-Hinweis; Wohnen auf Zeit an → Abschnitt `#wohnen-auf-zeit` darunter; beides an → beides |
| an, **und** es gibt Häuser mit Urlaub **und** Häuser mit Wohnen auf Zeit | Umschalter „Ferien im Chalet \| Ihr eigenes Chalet“ über den Karten; nur Häuser der gewählten Art (auch eine einzelne Karte); bei „Wohnen auf Zeit“ kein Preis | nur der Bereich der gewählten Art |

- Passt das gewählte Haus nicht zur gewählten Art, springt die Auswahl auf das erste passende.
- Kalender zeigt nur Häuser mit Urlaub (`kurzHaeuser` in `Index.tsx`).
- `abPreis()` liefert `null`, wenn ein Haus keinen Urlaub anbietet.
- Ein Haus ohne Vermietungsart zeigt weder Kalender noch Anfrage (Admin warnt).

**Abschnitt „Wohnen auf Zeit“ (`LongTermRental.tsx`, `#wohnen-auf-zeit`)**
- Links: Einleitung (`text_de/_en`), Angaben Mietdauer („längerfristig“, seit 11.12.2026 ohne Monate),
  Frei ab, Personen höchstens (`houses.max_guests`), „Anmeldung bei der Gemeinde notwendig“
  (wenn `registration_required`), „Miete: … nach der Besichtigung“, Liste „Inklusive“, Ablauf in
  5 Schritten (Anfrage → Besichtigung vor Ort/Video → persönliches Angebot → Vertrag + Kaution →
  Übergabe mit Protokoll + Anmeldung Gemeinde).
- Rechts: Mietanfrage (Name, E-Mail, Telefon, Einzug, Personen (Feld „Gewünschte Dauer“ seit 11.12.2026
  entfernt, `duration_months` wird leer gesendet), Anlass + Freitext, Haustier, Bestätigung Anmeldung Gemeinde
  (Pflicht, wenn verlangt), Nachricht) → Insert in die **Hausverwaltung** `rental_inquiries` (3.4e).
- Alle Texte i18n `longTerm.*`, `modeSwitch.*`, `chalets.longTerm` (de/en).

**Kalkulation und Angebot (seit 18.11.2026 in der Hausverwaltung)**

| Wo | Was |
|---|---|
| Hausverwaltung → Mieter → **Interessenten** | Anfragen, Status, Kalkulation je Haus, „Angebot erstellen“ → „Freigeben“ (Link wird kopiert) |
| Hausverwaltung → Übersicht | Banner „Wohnen auf Zeit“: neue Mietanfragen und Antworten auf Angebote, bis „Gesehen“ |
| Website `/angebot/<token>` (engl. `/offer/<token>`) | `pages/Angebot.tsx`, `noindex`; liest über `externalSupabase.rpc("get_rental_offer")`, Antwort über `respond_rental_offer`. Zeigt Haus, Grundmiete, NK, Gesamt, Kaution, Endreinigung, Einzug, Dauer, gültig bis, Konditionen; **annehmen** oder **Rückfrage**. i18n `offer.*`. |

Unterzeile im Titelbild (`Index.tsx`): `hero.brandSubtitleBoth` („Ferienhäuser und Wohnen auf
Zeit …“), wenn es Häuser mit Urlaub und mit Wohnen auf Zeit gibt; `hero.brandSubtitleLongTerm`,
wenn nur Wohnen auf Zeit; sonst wie bisher `hero.brandSubtitle`.

**„Jetzt buchen“ / „Buchungsanfrage“ / „Anfrage senden“ (18.11.2026, `src/lib/anfrageZiel.ts`):**
Auf der Startseite zählt das **gewählte Haus** und die sichtbare Vermietungsart (Index.tsx meldet
sie über `setStartseitenKontext`): Urlaub + direkt buchbar → „Jetzt buchen“ → `#booking`; Urlaub über
Plattform (Wald/Belvilla) → „Buchungsanfrage“ (`navigation.bookingRequest`) → `#booking` mit dem
Plattform-Hinweis; nur Wohnen auf Zeit → „Anfrage senden“ → `#wohnen-auf-zeit`. (Fehler bis dahin:
beim Wald Chalet unter „Urlaub“ sprang der Knopf zu Wohnen auf Zeit des Venediger Chalets.)
Ohne Startseiten-Kontext (Unterseiten) gilt die Regel über alle Häuser: mindestens ein Haus im Urlaub **direkt**
buchbar → „Jetzt buchen“/„Buchen“ → `#booking`; sonst mit Wohnen auf Zeit → „Anfrage senden“/„Anfragen“
→ `#wohnen-auf-zeit`; sonst (nur Plattform) → „Buchen“ → `#booking`. Der Klick schickt das Ereignis
`steinbock:anfrage-ziel` an `Index.tsx`; die Startseite wählt ein passendes Haus (und beim Umschalter
die Vermietungsart) und scrollt dann. Von Unterseiten: `navigate("/", { state: { anfrageZiel } })`.
i18n `navigation.requestNow`, `navigation.request`.

**Nach der Zusage (seit 18.11.2026, `components/OfferApplication.tsx`):** Die Angebotsseite zeigt
„Nächster Schritt: Selbstauskunft und Unterlagen“ — Formular Selbstauskunft (Einwilligung
Datenschutz Pflicht) und Upload Ausweis/Einkommensnachweis/Sonstiges (PDF/Bild, ≤ 20 MB).
Beides über `externalSupabase.functions.invoke("rental-portal")` (Hausverwaltung, Token-Prüfung);
Dateien gehen in Blöcken direkt zu OneDrive. E-Mail an Uli, Anzeige und „Als Mieter übernehmen“
liegen in der Hausverwaltung (`docs/Konzept-Wohnen-auf-Zeit.md` dort). i18n `offer.app.*`.

**Mietvertrag online unterschreiben (seit 30.11.2026, `components/OfferContractSign.tsx`):** Hat Uli in der
Hausverwaltung „Zur Unterschrift senden“ gedrückt (SQL 79 dort), zeigt die Angebotsseite statt Selbstauskunft/
Unterlagen den Schritt „Mietvertrag unterschreiben“ (Reihenfolge seit 30.11.2026 nach dem Probedurchgang mit
Angi): 1. Angaben (Name, Geburtsdatum, Staatsangehörigkeit, Pass-Nr., Anschrift, E-Mail, Telefon, weitere Bewohner),
2. Passkopie hochladen (Art „id“, wie Unterlagen), 3. ausgefüllten Vertrag prüfen (Text mit Markern ⟦…⟧, hier nur
Vorschau-Ersetzung; erscheint erst, wenn 1 + 2 vollständig sind, sonst Hinweis + Link „Vertrag schon jetzt ansehen“),
4. Energieausweis-Werte, zwei Häkchen, Unterschrift (oben jederzeit Knopf „Mietvertrag ansehen“ = Vorab-Ansicht mit
Platzhaltern; die Inventarliste wird NICHT gezeigt, nur Hinweis: Teil des Übergabeprotokolls, wird bei der
Schlüsselübergabe gemeinsam durchgegangen und unterschrieben) mit Finger/Maus (`components/SignaturePad.tsx`) → `rental-portal` `signContract` (dort werden
die Angaben verbindlich eingesetzt, Prüfwert SHA-256, Nachweis). Daten über `rental-portal` `getContract`
(Query-Key `offer-contract`). Aufrufe der Edge Function gemeinsam in `lib/rentalPortal.ts` (auch für
`OfferApplication`). i18n `offer.contract.*`. Freigabe und PDF in der Hausverwaltung.
**Vertrags-Webapp (seit 30.11.2026, `pages/Vertrag.tsx`):** `/vertrag/<token>` (engl. `/contract/<token>`), `noindex`,
eigenständig ohne Navigation/Footer/Installationshinweis (`InstallPromptAusserVertrag` in `App.tsx`), nur Kopfzeile mit
Sprachumschalter. Gleicher Token und dieselbe Komponente `OfferContractSign` — Reihenfolge: 1. Angaben,
2. Passkopie, 3. ausgefüllten Vertrag prüfen, 4. Häkchen, unterschreiben und absenden; oben „Mietvertrag ansehen“,
Inventarliste nur als Hinweis auf das Übergabeprotokoll. Diesen Link kopiert die
Hausverwaltung bei „Zur Unterschrift senden“. Vor dem Senden: Hinweis „noch nicht bereit“.

**Eigene Seite „Chalets auf Zeit“ (seit 22.11.2026, `pages/ChaletsAufZeit.tsx`):** `/chalets-auf-zeit`
(Alias `/long-stay-chalets`, kanonisch immer `/chalets-auf-zeit`, steht in `scripts/generate-sitemap.ts` — die Sitemap wird bei jedem Build daraus neu erzeugt, `public/sitemap.xml` nie von Hand ändern). Zeigt nur
Häuser mit `offer_long_term` (Umschaltleiste bei mehreren): Titelbild des Hauses, Mietanfrage
(`LongTermRental`, Anker `#wohnen-auf-zeit`), Über das Haus, Kennzahlen, Ausstattung, Rundgang, Galerie,
Über uns. Alle Hausinhalte aus der DB wie auf der Startseite. Titel/Beschreibung für Google und
Titelbild-Text: i18n `longTermPage.*` (Markentexte, keine Hausdaten). Menüpunkt „Chalets auf Zeit“
(`navigation.longTerm`) nur, wenn ein sichtbares Haus Wohnen auf Zeit anbietet. „Anfrage senden“ im Menü
scrollt auf dieser Seite zur Anfrage statt zur Startseite. Anlass: Google fand die Langzeitmiete nicht,
weil sie nur ein Abschnitt der Startseite war. Diesen Link in Portal-Inseraten (ImmoScout24, HousingAnywhere) verwenden.

**Noch nicht gebaut:** Max lesend, weitere Portale. (Video: erledigt, 5g.
Mietvertrag + Übergabeprotokoll + Inventarliste: erledigt 18.11.2026 in der Hausverwaltung, SQL 74 —
siehe dort `docs/Konzept-Wohnen-auf-Zeit.md`, Abschnitt Paket D. Die Website ist davon nicht betroffen.)

## 5h. „Zur Zeit vermietet“ und Warteliste (seit 29.11.2026)

Anlass: Das Venediger Chalet wird langfristig vermietet. Wunsch Uli: Sobald der Mietvertrag unterschrieben
ist, zeigt die Website das Chalet als **„Zur Zeit vermietet“** — weiter mit Bildern, Video und Beschreibung,
und attraktiv für andere, sich auf die **Warteliste** setzen zu lassen. Ohne Datum („wieder frei ab …“):
der Vertrag verlängert sich ggf. automatisch, das Ende ist nicht sicher.

**Woher „vermietet“ kommt:** aus der **Hausverwaltung**, Funktion `get_rented_houses()`
(SQL `hausmanagement-selfhosted/supabase/SQL/77_warteliste_vermietet.sql`, anon EXECUTE, security definer).
Sie liefert nur Haus-IDs der Hausverwaltung (= `houses.external_house_id`), keine Mieterdaten.
Regel genau wie in der Hausverwaltung („leer stehend“, `lib/propertyIssues.ts hasTenant`):
`houses.rental_type = 'long_term'` **und** `tenant_info.tenant_name` ausgefüllt. Der Mieter wird beim
Hochladen des unterschriebenen Vertrags automatisch eingetragen (Hausverwaltung Paket D2). Mieter dort
entfernt → auf der Website wieder frei. In der Website-DB wird dafür **nichts** gespeichert, kein Schalter.

Code: `hooks/useRentedHouses.ts` (`istVermietet(haus)`, Query-Key `rented-houses`, 5 Min.). Fehlt die Funktion
oder schlägt der Aufruf fehl → kein Haus gilt als vermietet (Website zeigt wie bisher die Mietanfrage).

| Wo | Was ändert sich bei einem vermieteten Haus |
|---|---|
| Hauskarten (`ChaletCards.tsx`) | schräges Banner **„Zur Zeit vermietet“** (`chalets.rented`) quer über die Karte — im Titelbild und in der großen Variante; seit 30.11.2026 **kein** zusätzliches Abzeichen mehr (vorher doppelt), „Chalet auf Zeit“ entfällt bei vermieteten Häusern |
| Abschnitt `#wohnen-auf-zeit` (`LongTermRental.tsx` → `LongTermWaitlist.tsx`) | Kopf „Zur Zeit vermietet“ / „Dieses Chalet ist zur Zeit vermietet“; links Status, Mietdauer, Personen, Anmeldung, „Miete nach Besichtigung“, Inklusive, 3 Schritte der Vormerkung; rechts **Vormerk-Formular** statt Mietanfrage |
| Vormerk-Formular | Name, E-Mail, Telefon, frühester Einzug (**freiwillig**), Personen, Haustier, Nachricht, je anderes Haus Häkchen „Ich interessiere mich auch für das …“ → Insert Hausverwaltung `rental_inquiries` mit `kind = 'waitlist'`, `interested_house_ids` = `external_house_id` der angehakten Häuser |
| „Lieber jetzt schon in die Berge?“ | Kasten unter dem Formular: alle **anderen sichtbaren, nicht vermieteten** Häuser. Bietet das Haus Chalets auf Zeit an → „… ist als Chalet auf Zeit verfügbar“, sonst → „… können Sie als Ferienhaus auch für mehrere Wochen oder Monate mieten“. Knopf „<Haus> ansehen“: Startseite wählt das Haus (und beim Umschalter die passende Vermietungsart) und scrollt nach oben; auf `/chalets-auf-zeit` bleibt ein Chalet auf Zeit auf der Seite, ein reines Ferienhaus öffnet die Startseite (`navigate("/", { state: { hausId } })`) |
| Seite `/chalets-auf-zeit` | Haus bleibt gelistet (Schaufenster), mit Warteliste statt Anfrage |

- Kein Sonderfall „Wald“ im Code — welche Alternativen erscheinen, ergibt sich aus `is_active`,
  `offer_long_term` und „vermietet“.
- Bewusst **nicht** „ohne Anmeldung bei der Gemeinde“ formuliert (Uli 29.11.2026: erst bei Gemeinde/Tourismusverband
  klären, ab welcher Aufenthaltsdauer in einer touristischen Unterkunft eine Meldepflicht entsteht).
- Unverändert bei vermieteten Häusern: Kalender/Buchung (Urlaub), Menüknopf „Anfrage senden“ (führt zur Warteliste),
  Video-Schlusskarte.
- i18n: `longTerm.waitlist.*`, `chalets.rented` (de/en). Der Text „das {{house}}“ setzt einen sächlichen Hausnamen
  voraus („das Wald Chalet“) — bei einem anders benannten Haus i18n anpassen.
- **Reihenfolge:** zuerst SQL 77 in der Hausverwaltung ausführen, dann den Code hochladen (ohne SQL scheitert
  die Vormerkung, weil die Spalte `kind` fehlt).

## 5g. Video-Rundgang (seit 18.11.2026)

Ein Rundgang aus den **vorhandenen Galerie-Bildern** – keine eigene Tabelle, kein SQL, kein Upload.
Eine Zeichenfunktion (`src/lib/tour.ts`) wird zweimal genutzt:

| Wo | Komponente | Was |
|---|---|---|
| Website, vor der Galerie | `VirtualTour.tsx`, Anker `#rundgang` | Canvas 1280×720 spielt live im Browser (Start, Pause, nochmal, Vollbild). Wird auf `/galerie` und in der Admin-Vorschau eines Hauses nicht gezeigt. Fehlt, wenn das Haus weniger als 3 Bilder hat |
| Admin, Knopf „Video“ je Haus | `TourVideoDialog.tsx` | Format Querformat 16:9 (1920×1080, Website/YouTube/Portale) oder Hochformat 9:16 (1080×1920, Instagram/Reels/Stories); „Höchstens Bilder“ 12/18/24/30; Vorschau, „Video erzeugen“ mit Fortschritt + Abbrechen, Download `rundgang-<slug>-<sprache>-<format>.mp4` |

**Bildauswahl (`ladeTourBilder`)**: `gallery_images` des Hauses, Titelbild (`is_hero`) zuerst, dann nach
`categories.sort_order`, innerhalb der Kategorie nach `sort_order`; höchstens n Bilder (Website 24).
Titel aus `title`/`title_en`, Kategorie übersetzt nach Website-Sprache.

**Ablauf des Videos (`planErstellen`, `zeichneFrame`)**: Titelkarte 3,5 s (Marke, Hausname, Ort,
Zusatz) → je Bild 4,5 s mit langsamem Zoom/Schwenk („Ken Burns“), unten Kategorie + Bildtitel,
oben links „Steinbock Chalets“ → Schlusskarte 4 s. Überblendung 1 s. Bei 24 Bildern ca. 1:50 Min.
Zusatzzeile je nach Vermietungsart: nur Wohnen auf Zeit → `tour.longTerm`, beides → `tour.both`;
Schluss: Wohnen auf Zeit → `tour.endInquiry` („Mietanfrage: steinbockchalets.com“), sonst `tour.endBook`.

**Aufnahme (`aufnehmen`)**: `canvas.captureStream(30)` + `MediaRecorder`; MP4 (H.264), wenn der Browser
es kann (Chrome/Edge aktuell, Safari), sonst WebM. Die Aufnahme läuft **in Echtzeit** – Fenster offen
und sichtbar lassen (Hintergrund-Tabs drosseln die Bildrate). Sprache des Videos = aktuelle
Website-Sprache: für die englische Fassung oben auf EN umschalten und neu erzeugen.

**Voraussetzung**: Bilder werden mit `crossOrigin="anonymous"` geladen (Supabase-Storage liefert CORS) –
sonst wäre das Canvas „tainted“ und die Aufnahme schlägt fehl.

i18n: `tour.*` (title, subtitle, play, resume, again, pause, fullscreen, longTerm, both, endInquiry, endBook).

---

## 6. Admin-Bereich

Anmelden über „Admin“ oben rechts (Seite `/auth`). Admin ist, wer in
`user_roles` mit `role = 'admin'` steht (`src/hooks/useAdmin.ts`).

Unter dem Titelbild erscheint das Panel **„Häuser auf der Website“**
(`AdminHousesPanel.tsx`). Je Haus:

| Knopf | Dialog | schreibt in |
|---|---|---|
| Bilder | Admin-Vorschau der Galerie dieses Hauses (auch wenn ausgeschaltet) | `gallery_images`, Storage `gallery` |
| Texte & Daten (Stift) | `HouseFormDialog.tsx` | `houses` (Name, Ort, Texte, Merkmale, Kennzahlen, Kalender-ID, Reihenfolge) |
| Ausstattung | `HouseFeaturesDialog.tsx` | `house_features` des Hauses |
| Anfahrt | `HouseDirectionsDialog.tsx` | `house_directions` des Hauses |
| Über uns (oben, ganze Website) | `AboutUsDialog.tsx` | `about_us`, Storage `gallery/ueber-uns/` |
| Skigebiete (oben, für alle Häuser) | `SkiAreasDialog.tsx` | `ski_areas`, Storage `gallery/skigebiete/` |
| Umgebung | `HousePlacesDialog.tsx` | `house_places` des Hauses (Vorschläge aus OpenStreetMap) |
| Video (seit 18.11.2026) | `TourVideoDialog.tsx` | **schreibt nichts** — erzeugt im Browser ein MP4/WebM zum Herunterladen (5g) |
| Vermietung | `HouseBookingInfoDialog.tsx` | Vermietungsarten `houses.offer_short_term/offer_long_term`, `house_long_term` (Wohnen auf Zeit), `houses.direct_booking` + `house_booking_info` (Urlaub) |
| Einstellungen (oben, ganze Website) | `SiteSettingsDialog.tsx` | `site_settings.show_mode_switch` |
| Gäste-Link | — | kopiert `https://steinbockchalets.com/anfahrt/<slug>` |
| Preise | `HouseSettingsDialog.tsx` | `houses` (Preise, Gebühren, Zeiten) |
| Schalter | — | `houses.is_active` |
| Haus anlegen | `HouseFormDialog.tsx` (neu) | `houses`, **immer ausgeschaltet** angelegt |

**Speichern im Ausstattungs-Dialog:** löscht alle `house_features` des Hauses
und schreibt die Liste neu (in einem Rutsch). Zeilen ohne Überschrift werden
verworfen. Die Reihenfolge ergibt sich aus der Position in der Liste (Pfeile).
Werden alle Einträge gelöscht und gespeichert, zeigt die Website für dieses
Haus keine Kacheln bzw. keinen Ausstattungsabschnitt.

---

## 7. SQL-Dateien und Reihenfolge

Die Website-DB wird **nicht** über `supabase db push` gepflegt, sondern per SQL
im SQL-Editor von `wlmdjljyzdwvpqefwdmy`. Die Dateien unter
`supabase/migrations/` dienen der Nachvollziehbarkeit.

| Datei | wann | Inhalt |
|---|---|---|
| `01-schema.sql` (nicht im Repo) | 18.09.2026 | Tabellen, `is_admin()`, RLS, Bucket `gallery` — Umzug |
| `02-daten.sql` (nicht im Repo) | 18.09.2026 | Daten aus der alten DB, Bild-URLs umgeschrieben — Umzug |
| `20260918_zwei_haeuser.sql` | 18.09.2026 | Umbenennung, Wald anlegen (ausgeschaltet), Admin-Policy — **teilweise überholt**, Wald wurde über das Admin-Panel angelegt |
| `03-startseite.sql` (nicht im Repo) | 18.09.2026 | `houses.location`, `houses.highlights` |
| Kennzahlen/Ausstattung (nicht im Repo) | 18.09.2026 | `bedrooms`, `bathrooms`, `square_meters`, Tabelle `house_features` + RLS, `houses.highlights` → Highlight-Kacheln |
| `20260919_hausdaten_voreintragen.sql` | 19.09.2026 | Startwerte für jedes Haus (nur wo leer) |
| `20260919_anfahrt_je_haus.sql` | 19.09.2026 | Tabelle `house_directions` + RLS, Venediger-Anfahrt übernommen |
| `20260919_vermietung_ueber_plattform.sql` | 19.09.2026 | `houses.direct_booking`, Tabelle `house_booking_info`, Wald über Belvilla |
| `20260919_texte_englisch.sql` | 19.09.2026 | `_en`-Spalten in `houses` und `house_features`, englische Startwerte |
| `20260919_in_der_naehe.sql` | 19.09.2026 | Tabelle `house_places` + RLS (leer; Befüllung im Admin „Umgebung“) |
| `20260919_skigebiete.sql` | 19.09.2026 | Tabelle `ski_areas` + RLS, 6 Skigebiete mit Startwerten (nur wenn leer) |
| `20260920_ueber_uns.sql` | 20.09.2026 | Tabelle `about_us` (eine Zeile, leer, ausgeschaltet) + RLS |
| `20261118c_wohnen_auf_zeit_umzug_hausverwaltung.sql` | 18.11.2026 | löscht `long_term_inquiries`, `long_term_offers`, `long_term_calculation` + Funktionen (bricht ab, wenn noch Zeilen da sind) |
| `20261118b_wohnen_auf_zeit_kalkulation_angebot.sql` | 18.11.2026 | **überholt** (siehe 3.4e): Kalkulation/Angebote kurzzeitig in der Website-DB |
| `20261118_wohnen_auf_zeit.sql` | 18.11.2026 | `houses.offer_short_term/offer_long_term`, Tabellen `house_long_term` (Zeile je Haus), `long_term_inquiries`, `site_settings` + RLS. Schaltet nichts ein. |

> Die Umzugs- und Zwischen-SQL-Dateien vom 18.09.2026 liegen nicht im Repo.
> Das Tabellenschema von `house_features` ist oben in 3.2 festgehalten. Wer das
> Schema braucht: im SQL-Editor abfragen, nicht raten.

---

## 8. Bekannte Fallen

- **Veraltete Typen.** `src/integrations/supabase/types.ts` kennt
  `house_features` und die neuen `houses`-Spalten nicht. `tsc` meldet deshalb
  10 Fehler in `useHouseFeatures.ts`, `HouseFeaturesDialog.tsx` u. a. Der
  Vite-Build läuft trotzdem durch. **Prüfregel:** Die Zahl der Fehler vor und
  nach einer Änderung vergleichen (`npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -c "^src"`),
  neue Fehler sind echte Fehler.
- **Beobachter vor Daten.** Komponenten, die erst nach dem Laden erscheinen,
  dürfen `IntersectionObserver`/Refs nicht nur beim ersten Rendern einrichten
  (Fehler in `Stats.tsx`, behoben 19.09.2026).
- **Gemeinsame Query-Keys.** Zwei Abfragen mit gleichem Key, aber
  unterschiedlicher Spaltenliste überschreiben sich gegenseitig im Cache.
  `BookingForm.tsx` nutzt deshalb `houses-booking`, nicht `houses-active`.
- **Slug/Name sind keine Schlüssel.** Die Migration nennt Wald `wald`, die DB
  `wald-chalet`; das Venediger-Haus hieß schon „Haupthaus“, „Steinbock
  Chalet“, „Venediger Chalets“ und „Venedigersiedlung Chalet“.
- **SQL „nur wo leer“ gleicht nicht an.** Ein Skript, das nur Häuser ohne
  Einträge befüllt, lässt vorhandene Einträge stehen. Wer gleiche Werte für
  alle Häuser will, muss ausdrücklich ersetzen (siehe Session 19.09.2026).
- **Direktes Hochladen = live.** Code, der neue Spalten braucht, vor dem SQL
  hochgeladen → Fehler oder leere Bereiche auf der Live-Seite.

---

- **Supabase-Traffic (Egress).** Bilder aus dem Storage zählen als „Cached egress“
  (Free-Plan 5,5 GB/Monat). Nie Originalfotos hochladen (immer `lib/bilder.ts`), im
  Raster immer `vorschauUrl()` + `loading="lazy"`, keine Bilder vorladen, die der Gast
  nicht angefordert hat (Rundgang lud bis 30.11.2026 bei jedem Besuch 24 Originale).
  Der Service Worker cacht Storage-Bilder mit `CacheFirst` (`vite.config.ts`) — diese
  Regel muss vor der allgemeinen `supabase.co`-Regel (NetworkFirst) stehen.

## 9. Offene Punkte

1. `supabase/config.toml` zeigt noch auf `xcohqbdgzprkixeycdhk` → auf
   `wlmdjljyzdwvpqefwdmy` ändern.
2. `.env.example`: Kommentar „Supabase / Lovable Cloud connection“ ist irreführend.
3. `src/integrations/supabase/types.ts` neu erzeugen (Supabase CLI
   `gen types` gegen `wlmdjljyzdwvpqefwdmy`), damit `tsc` wieder sauber ist.
4. Edge Function `translate-review` im neuen Projekt bereitstellen (samt
   API-Schlüssel). Ob das geschehen ist, ist **nicht verifiziert**. Solange sie
   fehlt, funktioniert die automatische Übersetzung von Bewertungen nicht. Sie
   ruft außerdem `ai.gateway.lovable.dev` auf — das Lovable-Gateway gibt es
   für dieses Projekt nicht mehr; die Funktion muss auf einen eigenen
   KI-Zugang umgestellt werden.
5. `Testimonials.tsx` zeigt die Bewertungen aller Häuser, nicht nur die des
   gewählten.
6. Strukturierte Daten (`index.html`, `Index.tsx`), SEO-Texte, `llms.txt`, Regionsseite
   kennen nur Neukirchen. (Anfahrt: erledigt 19.09.2026.)
7. Vorschlagswerte für Preise in `HouseSettingsDialog.tsx` fest im Code.
8. Ungenutzte i18n-Texte (`about.description1/2`, `about.highlights.*`,
   `features.items.*`) entfernen, sobald beide Häuser gepflegt sind.
9. ~~Englische Texte für Beschreibung/Highlights/Ausstattung~~ — erledigt 19.09.2026 (3.1a).
10. Backups: Beide Datenbanken sind im Free-Tarif ohne Backups. Regelmäßigen
    Export oder bezahlten Tarif erwägen.
11. Ungenutzte Supabase-Datenbanken im Vercel-Team (Überbleibsel aus Lovable-
    und Vercel-Experimenten) aufräumen.
13. Datenschutzerklärung, Abschnitt „Hosting“ nennt noch „Supabase und Lovable Cloud“ —
    tatsächlich Vercel (Hosting) + Supabase (Datenbank). Text von Uli freigeben lassen.
14. ~~Skigebiete~~ — erledigt 19.09.2026 (5d). Offen: leere Werte (siehe 5d) prüfen/ergänzen,
    Anfahrtszeiten prüfen, eigene Fotos je Skigebiet; ggf. Menüpunkt „Skigebiete“.
12. `hausmanagement-selfhosted/docs/Steinbock-Chalets-Gesamtdokumentation-MASTER.md`
    nennt noch die alte Website-DB → Einfügetext
    `MASTER-Einfuegetext-Website-2026-09-19.md` einarbeiten.
15. **Wohnen auf Zeit:** Unterlagen-Upload, „Als Mieter übernehmen“ und E-Mail an Uli erledigt
    18.11.2026. Offen: Max lesend — siehe Hausverwaltung `docs/Konzept-Wohnen-auf-Zeit.md`.
17. **Datenschutzerklärung** um Mietinteressenten ergänzen (Selbstauskunft, Ausweis,
    Einkommensnachweis: Zweck, Speicherort OneDrive/Supabase, Speicherdauer, Löschung bei Absage).
    Text von Uli freigeben lassen.
16. ~~Menü „Buchen“/„Jetzt buchen“ ins Leere~~ — erledigt 18.11.2026 (5f, `lib/anfrageZiel.ts`).
18. ~~**„Ohne Mindestdauer / längerfristig“ fehlt im Repo**~~ — erledigt 11.12.2026 im Code (3j, ohne SQL:
    die Spalten bleiben, werden nur nicht mehr angezeigt). Ursprünglicher Befund: Die Projekt-Doku (claude.ai, Stand 18.11.2026) beschreibt
    `20261118d_chalets_auf_zeit_ohne_mindestdauer.sql` und die Anzeige „Mietdauer: längerfristig“. Im Repo gibt es
    weder die SQL-Datei noch den Code (`LongTermRental.tsx` zeigt „ab 6 Monaten“, Rückfall 6). Prüfen, ob die
    Dateien damals nicht hochgeladen wurden (festgestellt 29.11.2026).
19. Datenschutzerklärung: Vormerkung (Warteliste) — Zweck „Information, wenn das Chalet frei wird“, Löschung auf Wunsch.
    Text von Uli freigeben lassen (zusammen mit 17).

---

## 10. Änderungsprotokoll dieser Doku

| Datum | Änderung |
|---|---|
| 20.12.2026 | Firmenlogo „Steinbock mit Blume“ in Navigation, Vertrags-Webapp, Favicon und App-Symbolen (4b) |
| 11.12.2026 | Umschalter „Ferien im Chalet \| Ihr eigenes Chalet“; keine Monatsangaben mehr auf der Website, Dauer-Feld der Mietanfrage entfernt (5f, 5g, 9) |
| 29.11.2026 | Plattform-Häuser (Wald): Anfrageformular ohne Preise unter dem Belvilla-Hinweis (5b); Kalender-Fix in der Hausverwaltung (SQL 78) |
| 29.11.2026 | „Zur Zeit vermietet“ aus der Hausverwaltung + Warteliste, Alternativen (2.3, 5h, 9) |
| 22.11.2026 | `vercel.json` (Unterseiten lieferten 404), Bing Webmaster Tools, eigene Seite `/chalets-auf-zeit` (2.1, 5f) |
| 18.11.2026 | „Wohnen auf Zeit“ heißt auf der Website „Chalets auf Zeit“ (5f) |
| 18.11.2026 | Neue Farbwelt „Blattgrün“ statt Holzbraun (4a) |
| 18.11.2026 | Buchen-Knopf folgt dem gewählten Haus; „Buchungsanfrage“ bei Plattform-Häusern (5f) |
| 18.11.2026 | Hinweis: Mietvertrag (Paket D) liegt in der Hausverwaltung (5f) |
| 18.11.2026 | Video-Rundgang aus Galerie-Bildern: Abschnitt auf der Website + Video-Generator im Admin (5, 5g, 6) |
| 18.11.2026 | Selbstauskunft + Unterlagen auf der Angebotsseite (2.3, 5f, 9) |
| 30.11.2026 | Mietvertrag online unterschreiben auf der Angebotsseite (5f) |
| 30.11.2026 | Eigenständige Vertrags-Webapp `/vertrag/<token>` (5f) |
| 30.11.2026 | Vertrags-Webapp: Empfangsbestätigung Kaution als Kasten, Inventarliste offen nach Raum (5f) |
| 30.11.2026 | Hauskarten: Banner „Zur Zeit vermietet“ schräg quer über die Karte (`ChaletCards.tsx`, 5h) |
| 30.11.2026 | Bilder verkleinert + Vorschaubilder, Rundgang lädt erst auf Klick, Service-Worker-Cache für Storage-Bilder, Admin-Knopf „Bilder verkleinern“ (3.5, 8) — Supabase-Egress |
| 18.11.2026 | „Jetzt buchen“ → „Anfrage senden“, wenn nichts direkt buchbar ist (5f, 9) |
| 18.11.2026 | Anfragen/Kalkulation/Angebot in die Hausverwaltung umgezogen; Unterzeile Titelbild (2.3, 3.4e, 5f, 6, 7, 9) |
| 18.11.2026 | Wohnen auf Zeit, Schritt 3+4: Kalkulation und Angebot (3.4g–h, 5f, 6, 7, 9) |
| 18.11.2026 | Wohnen auf Zeit, Schritt 1+2 (3.1, 3.4d–f, 5f, 6, 7, 9) |
| 20.09.2026 | „Über uns“ als eigener Abschnitt (3.4c, 5e) |
| 19.09.2026 | Hauskarte: kein Sprung nach unten beim Klick (5) |
| 19.09.2026 | Skigebiete als Liste statt Karten (5d) |
| 19.09.2026 | Skigebiete (3.4b, 5d) |
| 19.09.2026 | Titelbild folgt dem gewählten Haus; Umschaltleiste auf der Startseite entfernt (5) |
| 19.09.2026 | In der Nähe (3.4a, 5c), Datenschutz-Abschnitt OpenStreetMap |
| 19.09.2026 | Zweisprachigkeit (3.1a) |
| 19.09.2026 | Vermietung über Plattform (3.4, 5b) |
| 19.09.2026 | Anfahrt je Haus (3.3, 5a), Belvilla-Konzept festgehalten |
| 19.09.2026 | Erstfassung: Infrastruktur, Datenbanken, Datenmodell, Grundsatz „alles aus der DB“, Seitenaufbau, Admin, SQL, Fallen, offene Punkte |
