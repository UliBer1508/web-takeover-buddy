import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Play, Pause, RotateCcw, Maximize, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectableHouse } from "@/hooks/useHouseSelection";
import { useSprache } from "@/lib/sprache";
import { ladeTourBilder, bilderLaden, planErstellen, zeichneFrame, TourPlan, TourTexte } from "@/lib/tour";
import { vorschauUrl } from "@/lib/bilder";

/** Texte für Titel- und Schlusskarte — gemeinsam für Website und Admin-Aufnahme. */
export const useTourTexte = (house: SelectableHouse | null): TourTexte | null => {
  const { t } = useTranslation();
  if (!house) return null;
  return {
    haus: house.name,
    zeile: house.location,
    zusatz: house.offer_long_term && !house.offer_short_term
      ? t("tour.longTerm")
      : house.offer_long_term
        ? t("tour.both")
        : null,
    schluss: house.offer_long_term && !(house.offer_short_term && house.direct_booking !== false)
      ? t("tour.endInquiry")
      : t("tour.endBook"),
    marke: "Steinbock Chalets",
  };
};

/** Lädt Bilder und baut den Plan (gemeinsam für Website und Admin). */
export const useTourPlan = (house: SelectableHouse | null, maxBilder = 24, aktiv = true) => {
  const { t } = useTranslation();
  const sprache = useSprache();
  const texte = useTourTexte(house);
  return useQuery({
    queryKey: ["tour-plan", house?.id, sprache, maxBilder, texte?.zusatz, texte?.schluss],
    queryFn: async (): Promise<TourPlan | null> => {
      if (!house || !texte) return null;
      const kat = (name: string, fallback: string) => {
        const x = t(`gallery.categories.${name}`);
        return x.startsWith("gallery.categories.") ? fallback : x;
      };
      const infos = await ladeTourBilder(house.id, kat, sprache, maxBilder);
      const { bilder, infos: ok } = await bilderLaden(infos);
      return bilder.length >= 3 ? planErstellen(bilder, ok, texte) : null;
    },
    enabled: !!house && aktiv,
    staleTime: 10 * 60 * 1000,
  });
};

/**
 * Abschnitt „Rundgang“ (#rundgang): Video-Rundgang aus den Galerie-Bildern des gewählten
 * Hauses, live im Browser abgespielt (lib/tour.ts). Fehlt bei weniger als 3 Bildern ganz
 * (Grundsatz: fehlende Inhalte = Block weglassen).
 *
 * Seit 30.11.2026 werden die bis zu 24 Großbilder erst beim Klick auf „Abspielen“ geladen.
 * Vorher holte jeder Besuch der Startseite alle Bilder in voller Größe, auch wenn niemand
 * den Rundgang ansah — Hauptgrund für den überschrittenen Supabase-Traffic. Bis zum Klick
 * zeigt der Block nur das Vorschaubild des ersten Bildes.
 */
const VirtualTour = ({ house }: { house: SelectableHouse | null }) => {
  const { t } = useTranslation();
  const sprache = useSprache();
  const [angefordert, setAngefordert] = useState(false);
  // Nur die Liste aus der Datenbank (keine Bilddateien): gibt es genug Bilder, welches ist das erste?
  const { data: liste } = useQuery({
    queryKey: ["tour-liste", house?.id, sprache],
    queryFn: () => ladeTourBilder(house!.id, (_n, f) => f, sprache),
    enabled: !!house,
    staleTime: 10 * 60 * 1000,
  });
  const { data: plan, isLoading } = useTourPlan(house, 24, angefordert);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rahmenRef = useRef<HTMLDivElement>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [gestartet, setGestartet] = useState(false);
  const zeitRef = useRef(0);
  const letzteRef = useRef<number | null>(null);

  // Haus gewechselt → zurück auf Anfang
  useEffect(() => {
    setLaeuft(false); setGestartet(false); setAngefordert(false); zeitRef.current = 0; letzteRef.current = null;
  }, [house?.id]);

  // Nach dem Klick: sobald die Bilder geladen sind, sofort abspielen
  useEffect(() => {
    if (angefordert && plan && !gestartet) { setGestartet(true); setLaeuft(true); }
  }, [angefordert, plan, gestartet]);

  // Standbild (Titelkarte), solange nicht gespielt wird
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx && plan && !laeuft) zeichneFrame(ctx, plan, Math.max(zeitRef.current, plan.dauerTitel * 0.6));
  }, [plan, laeuft]);

  useEffect(() => {
    if (!laeuft || !plan) return;
    let id = 0;
    const schritt = (jetzt: number) => {
      const ctx = canvasRef.current?.getContext("2d");
      if (!ctx) return;
      if (letzteRef.current !== null) zeitRef.current += (jetzt - letzteRef.current) / 1000;
      letzteRef.current = jetzt;
      if (zeitRef.current >= plan.gesamt) {
        zeichneFrame(ctx, plan, plan.gesamt);
        setLaeuft(false);
        letzteRef.current = null;
        return;
      }
      zeichneFrame(ctx, plan, zeitRef.current);
      id = requestAnimationFrame(schritt);
    };
    id = requestAnimationFrame(schritt);
    return () => { cancelAnimationFrame(id); letzteRef.current = null; };
  }, [laeuft, plan]);

  if (!house) return null;
  if (!liste || liste.length < 3) return null;
  if (angefordert && !isLoading && !plan) return null;
  const poster = vorschauUrl(liste[0].url);

  const abspielen = () => {
    if (!plan) { setAngefordert(true); return; }
    if (zeitRef.current >= plan.gesamt) zeitRef.current = 0;
    setGestartet(true);
    setLaeuft(true);
  };

  return (
    <section id="rundgang" className="py-16 md:py-20 bg-muted/30">
      <div className="container mx-auto px-4 max-w-5xl">
        <div className="text-center mb-8">
          <h2 className="text-3xl md:text-4xl font-bold mb-3">{t("tour.title")}</h2>
          <p className="text-muted-foreground">{t("tour.subtitle", { house: house.name })}</p>
        </div>
        <div ref={rahmenRef} className="relative rounded-2xl overflow-hidden shadow-xl bg-[#1e2a23] aspect-video">
          {!plan ? (
            <>
              <img src={poster} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-0 bg-[#121e18]/55" />
              <button
                type="button"
                onClick={abspielen}
                disabled={angefordert}
                className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-white"
                aria-label={t("tour.play")}
              >
                <span className="text-2xl md:text-4xl font-bold drop-shadow">{house.name}</span>
                <span className="flex items-center gap-2 h-14 px-6 rounded-full bg-primary text-primary-foreground font-semibold shadow-xl">
                  {angefordert
                    ? <Loader2 className="h-5 w-5 animate-spin" />
                    : <Play className="h-5 w-5" />}
                  {t("tour.play")}
                </span>
              </button>
            </>
          ) : (
            <>
              <canvas ref={canvasRef} width={1280} height={720} className="w-full h-full" aria-label={t("tour.title")} />
              {!laeuft && (
                <button
                  type="button"
                  onClick={abspielen}
                  className="absolute inset-0 flex items-center justify-center bg-black/10 hover:bg-black/20 transition-colors"
                  aria-label={t("tour.play")}
                >
                  <span className="flex items-center gap-2 h-14 px-6 rounded-full bg-primary text-primary-foreground font-semibold shadow-xl">
                    {gestartet && plan && zeitRef.current >= plan.gesamt
                      ? <><RotateCcw className="h-5 w-5" />{t("tour.again")}</>
                      : <><Play className="h-5 w-5" />{gestartet ? t("tour.resume") : t("tour.play")}</>}
                  </span>
                </button>
              )}
              {laeuft && (
                <div className="absolute bottom-3 right-3 flex gap-2">
                  <Button size="icon" variant="secondary" aria-label={t("tour.pause")} onClick={() => setLaeuft(false)}>
                    <Pause className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="secondary" aria-label={t("tour.fullscreen")}
                    onClick={() => rahmenRef.current?.requestFullscreen?.().catch(() => undefined)}>
                    <Maximize className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
};

export default VirtualTour;
