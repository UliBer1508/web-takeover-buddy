import { useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, FileSignature } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import OfferContractSign, { type VertragZurUnterschrift } from "@/components/OfferContractSign";
import { externalSupabase } from "@/integrations/external-supabase/client";
import { portal } from "@/lib/rentalPortal";

interface AngebotKopf {
  house_name: string;
  house_location: string | null;
  guest_name: string;
  language: "de" | "en";
  status: string;
}

/**
 * Eigenständige Vertrags-Webapp (seit 30.11.2026): /vertrag/<token> bzw. /contract/<token>.
 * Der Mieter landet direkt in der Unterschrift — ohne Menü, Fußzeile und Startseite der Website.
 * Gleicher Token und gleiche Komponente wie der Schritt auf der Angebotsseite (`OfferContractSign`),
 * also kein zweiter Ablauf: Daten über `get_rental_offer` (Kopf) und `rental-portal` getContract,
 * Unterschrift über signContract. Den Link kopiert die Hausverwaltung („Zur Unterschrift senden“).
 * Die Angebotsseite /angebot/<token> bleibt unverändert nutzbar.
 */
const Vertrag = () => {
  const { token = "" } = useParams();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const spracheGesetzt = useRef(false);

  const { data: kopf, isLoading: l1 } = useQuery({
    queryKey: ["offer", token],
    queryFn: async () => {
      const { data, error } = await (externalSupabase as any).rpc("get_rental_offer", { p_token: token });
      if (error) throw error;
      return (data ?? null) as AngebotKopf | null;
    },
    retry: false,
    refetchOnWindowFocus: false,
  });

  const { data: vertrag, isLoading: l2 } = useQuery({
    queryKey: ["offer-contract", token],
    enabled: kopf?.status === "accepted",
    queryFn: () => portal<VertragZurUnterschrift>({ action: "getContract", token }),
    retry: false,
    refetchOnWindowFocus: false,
  });

  // Sprache des Angebots beim ersten Laden; danach entscheidet der Mieter (Umschalter oben)
  useEffect(() => {
    if (!kopf || spracheGesetzt.current) return;
    spracheGesetzt.current = true;
    if (kopf.language && !i18n.language?.startsWith(kopf.language)) i18n.changeLanguage(kopf.language);
  }, [kopf, i18n]);

  const laedt = l1 || (kopf?.status === "accepted" && l2);

  return (
    <div className="min-h-screen bg-muted/30">
      <Helmet>
        <title>{t("offer.contract.title")} | Steinbock Chalets</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto max-w-3xl px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <img src="/steinbock-logo.png" alt="" className="h-10 w-10 object-contain" />
            <div className="min-w-0 leading-tight">
              <div className="font-semibold truncate">Steinbock Chalets</div>
              <div className="text-xs text-muted-foreground truncate">
                {kopf ? `${t("offer.contract.title")} · ${kopf.house_name}` : t("offer.contract.title")}
              </div>
            </div>
          </div>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 space-y-4">
        {laedt ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : !kopf ? (
          <Card>
            <CardHeader>
              <CardTitle>{t("offer.notFoundTitle")}</CardTitle>
              <CardDescription>{t("offer.notFoundText")}</CardDescription>
            </CardHeader>
          </Card>
        ) : !vertrag?.available ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><FileSignature className="h-5 w-5 text-primary" />{t("offer.contract.notReadyTitle")}</CardTitle>
              <CardDescription>{t("offer.contract.notReadyText", { name: kopf.guest_name })}</CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {t("offer.greeting", { name: kopf.guest_name })} {t("offer.contract.appIntro", { house: kopf.house_name })}
            </p>
            <OfferContractSign
              token={token}
              data={vertrag}
              onChanged={() => queryClient.invalidateQueries({ queryKey: ["offer-contract", token] })}
            />
          </>
        )}
        <p className="text-center text-xs text-muted-foreground pt-4">Steinbock Chalets</p>
      </main>
    </div>
  );
};

export default Vertrag;
