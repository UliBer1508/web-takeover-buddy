import { supabase } from "@/integrations/supabase/client";

/**
 * Bilder verkleinern (30.11.2026).
 *
 * Grund: Supabase meldete, dass der Free-Plan beim „Cached egress“ (5,5 GB/Monat)
 * überschritten war. Ursache: Fotos lagen in Originalgröße (Handyfotos 3–8 MB) im
 * Bucket `gallery`, und Galerie, Hauskarten und Rundgang luden diese Originale bei
 * jedem Besuch.
 *
 * Jetzt rechnet der Browser jedes Bild vor dem Hochladen um:
 *   - Großansicht   `<name>__opt.webp`   längste Kante 2400 px (Titelbild, Lightbox, Video)
 *   - Vorschaubild  `<name>__thumb.webp` längste Kante  800 px (Galerie-Raster, Hauskarten)
 * In der Datenbank steht nur die Adresse der Großansicht. Die Adresse des Vorschaubilds
 * ergibt sich daraus (`vorschauUrl`) — dafür braucht es keine neue Spalte.
 * Kann der Browser kein WebP erzeugen (ältere Safari), wird JPEG genommen (`__opt.jpg`).
 */

export const GROSS_KANTE = 2400;
export const VORSCHAU_KANTE = 800;
const QUALITAET = 0.82;
const BUCKET = "gallery";
/** Dateinamen sind eindeutig (Zeitstempel) → Browser und CDN dürfen ein Jahr cachen. */
const CACHE_SEKUNDEN = "31536000";

type Quelle = ImageBitmap | HTMLImageElement;

const quelleLaden = async (datei: Blob): Promise<Quelle> => {
  try {
    return await createImageBitmap(datei, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(datei);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
};

const masse = (q: Quelle) =>
  q instanceof HTMLImageElement ? { w: q.naturalWidth, h: q.naturalHeight } : { w: q.width, h: q.height };

const zuBlob = (canvas: HTMLCanvasElement, typ: string) =>
  new Promise<Blob | null>(resolve => canvas.toBlob(resolve, typ, QUALITAET));

/** Ein Bild auf höchstens `maxKante` verkleinern (nie vergrößern). */
const rechnen = async (q: Quelle, maxKante: number, typ: "image/webp" | "image/jpeg"): Promise<Blob> => {
  const { w, h } = masse(q);
  if (!w || !h) throw new Error("Bild hat keine Größe");
  const s = Math.min(1, maxKante / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * s));
  canvas.height = Math.max(1, Math.round(h * s));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nicht verfügbar");
  ctx.fillStyle = "#fff"; // JPEG kennt keine Transparenz
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(q, 0, 0, canvas.width, canvas.height);
  const blob = await zuBlob(canvas, typ);
  if (!blob) throw new Error("Bild konnte nicht umgerechnet werden");
  return blob;
};

let webpOk: boolean | null = null;
const zielTyp = async (): Promise<"image/webp" | "image/jpeg"> => {
  if (webpOk === null) {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const b = await zuBlob(c, "image/webp");
    webpOk = b?.type === "image/webp";
  }
  return webpOk ? "image/webp" : "image/jpeg";
};

export const istOptimiert = (url: string) => /__opt\.(webp|jpg)(\?|$)/.test(url);

/** Adresse des Vorschaubilds. Ältere, nicht umgerechnete Bilder behalten ihre Adresse. */
export const vorschauUrl = (url: string) => url.replace(/__opt\.(webp|jpg)(\?.*)?$/, "__thumb.$1$2");

export interface HochladenErgebnis {
  url: string;
  bytes: number;
}

/**
 * Bild umrechnen und hochladen. `pfadOhneEndung` z. B. `ueber-uns/1732990000`.
 * Gibt die öffentliche Adresse der Großansicht zurück.
 */
export const bildHochladen = async (
  datei: Blob,
  pfadOhneEndung: string,
  { vorschau = true, ueberschreiben = false }: { vorschau?: boolean; ueberschreiben?: boolean } = {}
): Promise<HochladenErgebnis> => {
  const q = await quelleLaden(datei);
  try {
    const typ = await zielTyp();
    const endung = typ === "image/webp" ? "webp" : "jpg";
    const optionen = { contentType: typ, cacheControl: CACHE_SEKUNDEN, upsert: ueberschreiben };

    const gross = await rechnen(q, GROSS_KANTE, typ);
    const pfad = `${pfadOhneEndung}__opt.${endung}`;
    const { error } = await supabase.storage.from(BUCKET).upload(pfad, gross, optionen);
    if (error) throw error;
    let bytes = gross.size;

    if (vorschau) {
      const klein = await rechnen(q, VORSCHAU_KANTE, typ);
      const { error: e2 } = await supabase.storage
        .from(BUCKET)
        .upload(`${pfadOhneEndung}__thumb.${endung}`, klein, optionen);
      if (e2) throw e2;
      bytes += klein.size;
    }

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(pfad);
    return { url: data.publicUrl, bytes };
  } finally {
    if (!(q instanceof HTMLImageElement)) q.close();
  }
};

/** Pfad im Bucket `gallery` aus einer öffentlichen Adresse, sonst null (fremde Adresse). */
export const pfadAusUrl = (url: string): string | null => {
  const m = url.match(/\/storage\/v1\/object\/public\/gallery\/([^?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
};

const ohneEndung = (pfad: string) => pfad.replace(/\.[^./]+$/, "");

/** Wo überall Bildadressen stehen (Tabelle, Spalte). */
export const BILD_SPALTEN: { tabelle: string; spalte: string; vorschau: boolean }[] = [
  { tabelle: "gallery_images", spalte: "url", vorschau: true },
  { tabelle: "about_us", spalte: "image_url", vorschau: false },
  { tabelle: "ski_areas", spalte: "image_url", vorschau: false },
  { tabelle: "house_directions", spalte: "house_image_url", vorschau: false },
  { tabelle: "house_directions", spalte: "map_image_url", vorschau: false },
];

export interface AltbildFortschritt {
  fertig: number;
  gesamt: number;
  fehler: string[];
  vorherBytes: number;
  nachherBytes: number;
}

/**
 * Einmalig: alle noch nicht umgerechneten Bilder neu speichern und die Adressen in der
 * Datenbank ersetzen. Die Originale bleiben im Bucket liegen (nichts wird gelöscht) —
 * sie werden nur nicht mehr ausgeliefert. Läuft mit dem Login des Admins.
 */
export const altbilderUmrechnen = async (
  melden: (f: AltbildFortschritt) => void,
  abgebrochen: () => boolean
): Promise<AltbildFortschritt> => {
  const db = supabase as any;
  const auftraege: { tabelle: string; spalte: string; vorschau: boolean; url: string }[] = [];
  for (const s of BILD_SPALTEN) {
    const { data, error } = await db.from(s.tabelle).select(s.spalte).not(s.spalte, "is", null);
    if (error) throw new Error(`${s.tabelle}: ${error.message}`);
    const urls = new Set<string>(((data ?? []) as any[]).map(z => z[s.spalte]).filter(Boolean));
    urls.forEach(url => {
      if (!istOptimiert(url) && pfadAusUrl(url)) auftraege.push({ ...s, url });
    });
  }

  const f: AltbildFortschritt = { fertig: 0, gesamt: auftraege.length, fehler: [], vorherBytes: 0, nachherBytes: 0 };
  melden({ ...f });

  for (const a of auftraege) {
    if (abgebrochen()) break;
    try {
      const antwort = await fetch(a.url, { cache: "no-store" });
      if (!antwort.ok) throw new Error(`Download ${antwort.status}`);
      const original = await antwort.blob();
      const neu = await bildHochladen(original, ohneEndung(pfadAusUrl(a.url)!), {
        vorschau: a.vorschau,
        ueberschreiben: true,
      });
      const { data: geaendert, error } = await db
        .from(a.tabelle)
        .update({ [a.spalte]: neu.url })
        .eq(a.spalte, a.url)
        .select(a.spalte);
      if (error) throw error;
      // RLS lässt ein verbotenes UPDATE still mit 0 Zeilen durch → ausdrücklich prüfen
      if (!geaendert?.length) throw new Error("Adresse nicht geändert (keine Berechtigung?)");
      f.vorherBytes += original.size;
      f.nachherBytes += neu.bytes;
    } catch (e: any) {
      f.fehler.push(`${a.tabelle}: ${pfadAusUrl(a.url)} — ${e?.message ?? e}`);
    }
    f.fertig++;
    melden({ ...f, fehler: [...f.fehler] });
  }
  return f;
};
