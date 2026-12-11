# Session 11.12.2026 — Umschalter „Ferien im Chalet | Ihr eigenes Chalet“, keine Monatsangaben

## Anlass

Uli: Die Bezeichnungen des Umschalters über den Hauskarten („Urlaub | Chalets auf Zeit“) passen nicht.
Beides ist Urlaub:

- **Wald Chalet** wird touristisch vermietet — wochenweise, auch über Monate, so lange der Gast will.
- **Venediger Chalet** wird als Urlaubschalet wie ein Haus vermietet (Mietvertrag).

Außerdem: **Keine Mindestdauer auf der Website.** Wie lange vermietet wird, hängt davon ab, wie vermietet
werden kann — das gehört ins Gespräch und in den Vertrag, nicht auf die Website.

## Entscheidungen (Uli)

| Frage | Entscheidung |
|---|---|
| Umschalter | **„Ferien im Chalet“ \| „Ihr eigenes Chalet“** — engl. „Holiday stay“ \| „Your own chalet“ |
| Marke „Chalets auf Zeit“ | bleibt (Überschrift, Menü, Seite `/chalets-auf-zeit`, Hauskarte, Video) |
| Monatsangaben | überall entfernt; Mietdauer = „längerfristig“ |
| Feld „Gewünschte Dauer“ in der Mietanfrage | ganz entfernt |

## Änderungen im Code

| Datei | Änderung |
|---|---|
| `src/i18n/locales/de.json`, `en.json` | `modeSwitch.short/long` neu; `longTerm.durationLong` neu („längerfristig“/„long-term“); `longTerm.subtitle` ohne „ab mehreren Monaten“; `tour.longTerm` ohne „ab 6 Monaten“; `longTermPage.heroSubtitle` und `metaDescription` ohne „Wintersaison oder ein Jahr“; entfernt: `longTerm.durationFrom`, `durationRange`, `desiredDuration`, `durationOpen`, `validation.duration` |
| `src/components/LongTermRental.tsx` | Mietdauer immer `longTerm.durationLong`; Liste `DAUERN`, Rückfall `?? 6`, Auswahlfeld und Pflichtprüfung „Gewünschte Dauer“ entfernt; Insert sendet `duration_months: null` |
| `src/components/LongTermWaitlist.tsx` | Mietdauer ebenfalls nur „längerfristig“ |
| `src/components/HouseBookingInfoDialog.tsx` | Hinweis im Admin: Mindest-/Höchstdauer sind nur interne Notizen, erscheinen nicht auf der Website |
| `src/components/RentalModeSwitch.tsx` | nur Kommentar |

**Kein SQL.** `house_long_term.min_months/max_months` bleiben bestehen (Admin), werden nur nicht angezeigt.
`rental_inquiries.duration_months` in der Hausverwaltung war schon bisher leer erlaubt („offen“ = `null`).
Unverändert: `longTerm.months` (wird von der Angebotsseite `/angebot/<token>` für das persönliche Angebot benutzt).

## Prüfung

- `npx vite build` läuft durch.
- `npx tsc --noEmit -p tsconfig.app.json`: 10 Fehler vorher, 10 nachher (bekannte veraltete Typen, WEBSITE-MASTER 8).
- Suche nach Resten (`durationFrom`, `DAUERN`, `werte.duration` …): keine.

## Hochladen

Alle Dateien in **einem** Commit (siehe Liste oben, plus `docs/WEBSITE-MASTER.md` und diese Datei).
Kein SQL vorher nötig.
