# Session 30.11.2026 – Bilder verkleinern (Supabase-Traffic)

## Anlass
Mail von Supabase (Organisation „steinbockchalets webseite“, Projekt `wlmdjljyzdwvpqefwdmy`):
Free-Plan-Kontingent überschritten, **„Cached egress“ soll unter 5,5 GB/Monat**. Bis
31.12.2026 Kulanz, danach Fair-Use-Regeln (Drosselung) oder Pro-Plan.

„Cached egress“ = Dateien aus dem Storage, die über das Supabase-CDN ausgeliefert werden,
hier praktisch nur die Bilder im Bucket `gallery`.

## Ursachen (im Code gefunden)
1. **Originalfotos im Storage.** `ImageUploadDialog.tsx` (und die Uploads in Über uns,
   Skigebiete, Anfahrt) speicherten die Datei unverändert, Handyfotos sind 3–8 MB.
2. **Galerie-Raster lud die Originale** (`Gallery.tsx`), ohne `loading="lazy"`.
3. **Video-Rundgang lud bei jedem Besuch der Startseite bis zu 24 Originale vor**
   (`VirtualTour.tsx` → `useTourPlan` mit `aktiv = true`), auch wenn niemand auf
   „Abspielen“ klickte. Seit 18.11.2026, also wahrscheinlich der größte Anteil.
4. **Service Worker** (`vite.config.ts`): Storage-Bilder fielen unter die Regel
   `supabase.co` → `NetworkFirst`, wurden also auch bei wiederkehrenden Besuchern neu geladen.

## Änderungen
| Datei | Was |
|---|---|
| `src/lib/bilder.ts` (neu) | Umrechnen im Browser (WebP, sonst JPEG): `__opt` 2400 px, `__thumb` 800 px; `vorschauUrl()`, `altbilderUmrechnen()`; Upload mit `cacheControl` 1 Jahr |
| `src/components/ImageUploadDialog.tsx` | Galerie-Upload über `lib/bilder.ts` (mit Vorschaubild) |
| `src/components/AboutUsDialog.tsx`, `SkiAreasDialog.tsx`, `HouseDirectionsDialog.tsx` | Upload über `lib/bilder.ts` (ohne Vorschaubild) |
| `src/components/Gallery.tsx` | Raster zeigt `vorschauUrl()`, `loading="lazy"`; Lightbox weiter Großansicht |
| `src/components/ChaletCards.tsx` | Hauskarten zeigen das Vorschaubild |
| `src/components/VirtualTour.tsx` | bis zum Klick nur Vorschaubild des ersten Bildes + Hausname; Großbilder erst nach Klick, dann startet der Rundgang von selbst |
| `vite.config.ts` | neue Regel `supabase-bilder` (CacheFirst, 30 Tage, 300 Einträge) vor der NetworkFirst-Regel |
| `src/components/BilderVerkleinernDialog.tsx` (neu) + `AdminHousesPanel.tsx` | Admin-Knopf „Bilder verkleinern“ für den Altbestand |

Kein SQL, keine neue Spalte: die Vorschau-Adresse ergibt sich aus dem Dateinamen.
Admin-Video (`TourVideoDialog`) nutzt weiter die Großansicht (2400 px reicht für 1920×1080).

## Nach dem Deploy (einmalig, Uli)
1. Auf steinbockchalets.com als Admin anmelden → Panel „Häuser auf der Website“ →
   **„Bilder verkleinern“** → Starten. Fenster offen lassen, bis 100 %.
2. Die Liste „nicht verkleinert“ muss leer sein. Bei Fehlern „Nochmal prüfen“
   (bereits umgerechnete Bilder werden übersprungen).
3. Die Originale bleiben im Bucket (Speicher, kein Traffic). Löschen erst, wenn
   alles geprüft ist, das ist ein eigener Schritt.
4. Nach ein paar Tagen im Supabase-Dashboard → Usage → „Cached egress“ prüfen.

## Prüfung
`npx tsc --noEmit -p tsconfig.app.json`: 10 Fehler vorher = 10 nachher (bekannte, Abschnitt 8).
`npx vite build`: grün; `dist/sw.js` enthält die Regel `supabase-bilder`.
Nicht im Browser getestet (kein Zugang zur Website-Datenbank aus dieser Sitzung).
