import { externalSupabase } from "@/integrations/external-supabase/client";

/**
 * Edge Function rental-portal in der HAUSVERWALTUNG (usblrulkcgucxtkhugck) — Kunde nicht angemeldet,
 * geprüft über den Angebots-Token. Gemeinsam für Selbstauskunft/Unterlagen (OfferApplication) und
 * Online-Unterschrift (OfferContractSign, seit 30.11.2026, SQL 79 dort).
 */
export const MAX_BYTES = 20 * 1024 * 1024;
export const ENDUNGEN = ["pdf", "jpg", "jpeg", "png", "heic", "heif", "webp"];
export type UnterlagenArt = "id" | "income" | "self" | "other";

export const portal = async <T,>(body: Record<string, unknown>): Promise<T> => {
  const { data, error } = await (externalSupabase as any).functions.invoke("rental-portal", { body });
  if (error) {
    let code = "server";
    try { code = (await error.context?.json())?.error ?? code; } catch { /* kein JSON */ }
    throw new Error(code);
  }
  return data as T;
};

/** Datei in Blöcken direkt zu Microsoft (Vielfache von 320 KiB), wie in der Hausverwaltung. */
export const putInChunks = async (uploadUrl: string, file: File, onProgress: (p: number) => void) => {
  const CHUNK = 5 * 320 * 1024;
  let start = 0;
  let last: any = null;
  while (start < file.size) {
    const end = Math.min(start + CHUNK, file.size);
    const res = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Range": `bytes ${start}-${end - 1}/${file.size}` },
      body: file.slice(start, end),
    });
    if (!res.ok && res.status !== 202) throw new Error("upload");
    if (res.status !== 202) last = await res.json();
    start = end;
    onProgress(Math.round((start / file.size) * 100));
  }
  if (!last?.id) throw new Error("upload");
  return last.id as string;
};

/**
 * Eine Unterlage hochladen (Art id/income/self/other). Prüft Endung und Größe vorab;
 * wirft Error mit Code: "type" | "size" | "too_many" | "upload" | "server" …
 */
export const unterlageHochladen = async (token: string, kind: UnterlagenArt, file: File, onProgress: (p: number) => void) => {
  const endung = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ENDUNGEN.includes(endung)) throw new Error("type");
  if (file.size > MAX_BYTES) throw new Error("size");
  const { uploadUrl } = await portal<{ uploadUrl: string }>({ action: "uploadSession", token, kind, fileName: file.name, size: file.size });
  const itemId = await putInChunks(uploadUrl, file, onProgress);
  await portal({ action: "uploadComplete", token, kind, itemId });
};
