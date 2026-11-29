import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { externalSupabase } from "@/integrations/external-supabase/client";

/**
 * Welche Häuser sind zur Zeit vermietet? (seit 29.11.2026)
 *
 * Quelle ist die HAUSVERWALTUNG (usblrulkcgucxtkhugck), Funktion get_rented_houses()
 * aus hausmanagement-selfhosted/supabase/SQL/77_warteliste_vermietet.sql. Sie liefert nur
 * Haus-IDs der Hausverwaltung (= houses.external_house_id hier), keine Mieterdaten.
 * „Vermietet“ = dort ist ein Mieter eingetragen — das passiert automatisch, sobald der
 * unterschriebene Mietvertrag hochgeladen ist.
 *
 * Fehlt die Funktion (SQL noch nicht ausgeführt) oder schlägt der Aufruf fehl, gilt
 * kein Haus als vermietet: die Website zeigt dann wie bisher die Mietanfrage.
 */
export const useRentedHouses = () => {
  const { data } = useQuery({
    queryKey: ["rented-houses"],
    queryFn: async () => {
      const { data, error } = await (externalSupabase as any).rpc("get_rented_houses");
      if (error) {
        console.error("Vermietete Häuser konnten nicht geladen werden:", error);
        return [] as string[];
      }
      return ((data ?? []) as { house_id: string }[]).map(z => z.house_id);
    },
    staleTime: 5 * 60 * 1000,
  });

  const ids = data ?? [];
  /** true, wenn das Haus (über external_house_id) zur Zeit vermietet ist. */
  const istVermietet = useCallback(
    (haus: { external_house_id: string | null } | null | undefined) =>
      !!haus?.external_house_id && ids.includes(haus.external_house_id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids.join(",")]
  );

  return { istVermietet };
};
