import { useQuery } from "@tanstack/react-query";
import { Users, ArrowRight, Image as ImageIcon, Home, BadgeCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { SelectableHouse, abPreis } from "@/hooks/useHouseSelection";
import { useSprache, lokal, lokalListe } from "@/lib/sprache";
import { useRentedHouses } from "@/hooks/useRentedHouses";

interface ChaletCardsProps {
  houses: SelectableHouse[];
  /** Gewähltes Haus - dessen Karte wird hervorgehoben. */
  selectedHouseId?: string | null;
  onSelectHouse: (houseId: string) => void;
  /**
   * "overlay" = kompakt am unteren Rand des Titelbilds, ohne Scrollen sichtbar.
   * "section" = grosse Karten als eigener Abschnitt weiter unten.
   */
  variant?: "overlay" | "section";
  /**
   * Vom Umschalter gewählte Vermietungsart. null = kein Umschalter: Karte zeigt
   * Preis (Urlaub) und ggf. den Hinweis „Wohnen auf Zeit“.
   */
  mietart?: "short" | "long" | null;
  /** Auch eine einzelne Karte zeigen (mit Umschalter: Gast soll sehen, welches Haus passt). */
  auchEinzeln?: boolean;
}

/** Ein Titelbild je Haus, in einer Abfrage fuer alle. */
const useCoverBilder = (houseIds: string[]) =>
  useQuery({
    queryKey: ['chalet-cover', houseIds.join(',')],
    queryFn: async () => {
      if (houseIds.length === 0) return {} as Record<string, string>;
      const { data, error } = await supabase
        .from('gallery_images')
        .select('house_id, url, is_hero, sort_order')
        .in('house_id', houseIds)
        .order('sort_order', { ascending: true });
      if (error) throw error;

      const map: Record<string, string> = {};
      (data || []).forEach(bild => {
        if (!bild.house_id) return;
        // Erstes Bild gewinnt, ein Hero-Bild sticht es aus.
        if (!map[bild.house_id] || bild.is_hero) map[bild.house_id] = bild.url;
      });
      return map;
    },
    enabled: houseIds.length > 0,
  });

const ChaletCards = ({ houses, selectedHouseId, onSelectHouse, variant = "overlay", mietart = null, auchEinzeln = false }: ChaletCardsProps) => {
  const { t } = useTranslation();
  const sprache = useSprache();
  const houseIds = houses.map(h => h.id);
  const { data: bilder = {} } = useCoverBilder(houseIds);
  // Zur Zeit vermietet (Hausverwaltung, seit 29.11.2026): Abzeichen statt „Chalet auf Zeit“.
  const { istVermietet } = useRentedHouses();

  // Preis nur in der Urlaubsansicht; „Wohnen auf Zeit“ ohne Preis (nach Besichtigung).
  const preisFuer = (haus: SelectableHouse) => (mietart === "long" ? null : abPreis(haus));
  const zeigtLang = (haus: SelectableHouse) =>
    mietart === "long" || (mietart === null && haus.offer_long_term);
  const langHinweis = (haus: SelectableHouse) =>
    zeigtLang(haus) && istVermietet(haus) ? (
      <span className="inline-flex items-center gap-1 font-semibold px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground">
        <BadgeCheck className="h-3 w-3" />
        {t('chalets.rented', 'Zur Zeit vermietet')}
      </span>
    ) : zeigtLang(haus) ? (
      <span className="inline-flex items-center gap-1 font-semibold text-primary">
        <Home className="h-3 w-3" />
        {t('chalets.longTerm', 'Chalet auf Zeit')}
      </span>
    ) : null;

  // Vermietet: Banner schräg quer über die Karte (Uli 30.11.2026: „das sieht doch keiner“).
  // Nur Anzeige (pointer-events-none) — die Karte bleibt klickbar (Warteliste/Alternativen).
  const vermietetBanner = (haus: SelectableHouse, gross = false) =>
    zeigtLang(haus) && istVermietet(haus) ? (
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-[-10%] right-[-10%] top-1/2 -translate-y-1/2 -rotate-6 z-10 bg-primary/90 text-primary-foreground text-center font-extrabold uppercase tracking-[0.2em] shadow-lg ${
          gross ? "py-2 text-base md:text-lg" : "py-1 text-xs md:text-sm"
        }`}
      >
        {t('chalets.rented', 'Zur Zeit vermietet')}
      </span>
    ) : null;

  // Bei einem Haus gibt es nichts zu wählen — dann sieht die Seite aus wie vorher.
  if (houses.length === 0 || (houses.length === 1 && !auchEinzeln)) return null;

  // ---------------------------------------------------------------- overlay
  if (variant === "overlay") {
    return (
      <div id="chalets" className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className={`grid gap-3 md:gap-4 mx-auto ${houses.length === 1 ? "max-w-md" : "sm:grid-cols-2 max-w-4xl"}`}>
          {houses.map(haus => {
            const bild = bilder[haus.id];
            const preis = preisFuer(haus);
            const gewaehlt = haus.id === selectedHouseId;
            return (
              <button
                key={haus.id}
                type="button"
                aria-pressed={gewaehlt}
                onClick={() => onSelectHouse(haus.id)}
                className={`group relative overflow-hidden flex items-center gap-3 md:gap-4 p-2.5 md:p-3 rounded-2xl text-left bg-background/92 hover:bg-background backdrop-blur-md shadow-xl transition-colors focus:outline-none focus:ring-2 focus:ring-primary ${
                  gewaehlt ? "border-2" : "border border-white/25"
                }`}
                style={gewaehlt ? { borderColor: haus.color } : undefined}
              >
                {vermietetBanner(haus)}
                {/* Bild */}
                <div className="w-16 h-16 md:w-20 md:h-20 rounded-xl overflow-hidden bg-secondary shrink-0">
                  {bild ? (
                    <img src={bild} alt={haus.name} loading="lazy" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <ImageIcon className="h-5 w-5" />
                    </div>
                  )}
                </div>

                {/* Text */}
                <div className="flex-grow min-w-0">
                  {haus.location && (
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: haus.color }}
                      />
                      <span className="text-[11px] md:text-xs text-muted-foreground truncate">
                        {haus.location}
                      </span>
                    </div>
                  )}
                  <div className="font-bold text-sm md:text-base leading-tight truncate">
                    {haus.name}
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] md:text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {haus.max_guests}
                    </span>
                    {preis !== null && (
                      <span className="font-semibold text-primary">
                        {t('chalets.from', 'ab')} {preis} €
                      </span>
                    )}
                    {langHinweis(haus)}
                  </div>
                </div>

                {/* Pfeil nur bei den anderen Häusern: „zu diesem Haus wechseln“ */}
                {!gewaehlt && (
                  <ArrowRight className="h-4 w-4 text-primary shrink-0 transition-transform group-hover:translate-x-1" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- section
  return (
    <section id="chalets" className="py-14 md:py-20 bg-muted/30">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">

        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-2 mb-8">
          <h2 className="text-3xl md:text-4xl font-bold">
            {t('chalets.title', 'Unsere Chalets')}
          </h2>
          <p className="text-muted-foreground">
            {t('chalets.subtitle', 'Wählen Sie Ihr Haus — Bilder, Verfügbarkeit und Preise je Chalet')}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 lg:gap-8">
          {houses.map(haus => {
            const bild = bilder[haus.id];
            const preis = preisFuer(haus);
            return (
              <button
                key={haus.id}
                type="button"
                onClick={() => onSelectHouse(haus.id)}
                className="group text-left bg-background border rounded-2xl overflow-hidden hover:shadow-xl transition-shadow focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <div className="relative h-48 md:h-56 bg-secondary overflow-hidden">
                  {vermietetBanner(haus, true)}
                  {bild ? (
                    <img
                      src={bild}
                      alt={haus.name}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-muted-foreground">
                      <ImageIcon className="h-7 w-7" />
                      <span className="text-xs">{t('chalets.noImage', 'Noch keine Bilder')}</span>
                    </div>
                  )}
                  {haus.location && (
                    <span className="absolute top-3 left-3 inline-flex items-center gap-2 h-7 px-3 rounded-full bg-foreground/70 text-background text-xs font-semibold backdrop-blur-sm">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: haus.color }}
                      />
                      {haus.location}
                    </span>
                  )}
                </div>

                <div className="p-5 md:p-6">
                  <div className="flex items-baseline justify-between gap-3 mb-2">
                    <h3 className="text-xl md:text-2xl font-bold">{haus.name}</h3>
                    {preis !== null && (
                      <span className="text-sm font-semibold text-primary whitespace-nowrap">
                        {t('chalets.from', 'ab')} {preis} € / {t('chalets.night', 'Nacht')}
                      </span>
                    )}
                  </div>

                  {lokal(haus.short_description, haus.short_description_en, sprache) && (
                    <p className="text-sm md:text-base text-muted-foreground leading-relaxed mb-4">
                      {lokal(haus.short_description, haus.short_description_en, sprache)}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 mb-5">
                    <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md bg-secondary text-secondary-foreground">
                      <Users className="h-3.5 w-3.5" />
                      {haus.max_guests} {t('chalets.guests', 'Gäste')}
                    </span>
                    {zeigtLang(haus) && (istVermietet(haus) ? (
                      <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md bg-primary text-primary-foreground font-semibold">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        {t('chalets.rented', 'Zur Zeit vermietet')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md bg-primary/10 text-primary font-semibold">
                        <Home className="h-3.5 w-3.5" />
                        {t('chalets.longTerm', 'Chalet auf Zeit')}
                      </span>
                    ))}
                    {lokalListe(haus.highlights, haus.highlights_en, sprache).slice(0, 3).map(merkmal => (
                      <span
                        key={merkmal}
                        className="text-xs px-2.5 py-1.5 rounded-md bg-secondary text-secondary-foreground"
                      >
                        {merkmal}
                      </span>
                    ))}
                  </div>

                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary group-hover:gap-3 transition-all">
                    {t('chalets.view', 'Chalet ansehen')}
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default ChaletCards;
