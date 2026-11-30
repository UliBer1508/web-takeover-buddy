import { Fragment, useState } from "react";
import { useTranslation } from "react-i18next";
import { format, parseISO } from "date-fns";
import { Loader2, Check, Upload, FileText, ShieldCheck, Zap } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/hooks/use-toast";
import { useSprache } from "@/lib/sprache";
import { euro } from "@/lib/euro";
import { portal, unterlageHochladen } from "@/lib/rentalPortal";
import SignaturePad from "@/components/SignaturePad";

/** Antwort von rental-portal getContract (Hausverwaltung, SQL 79). */
export interface VertragZurUnterschrift {
  available: boolean;
  sign_status?: "sent" | "signed_by_tenant";
  signed_at?: string | null;
  contract?: {
    title_de: string; title_en: string; subtitle: string;
    sections: { title_de: string; title_en: string; paragraphs: { key: string; de: string; en: string; type?: "positions" | "receipt" }[] }[];
    positions: { label_de: string; label_en: string; amount: number }[];
    total: number;
  };
  input?: Partial<Record<Feld, string>>;
  landlord_name?: string | null;
  energy?: { hwb: number | null; fgee: number | null; class: string | null; issued_on: string | null } | null;
  inventory?: { name: string; quantity: number | null; location: string | null }[];
  id_documents?: string[];
}

const FELDER = [
  "mieter_name", "mieter_geburtsdatum", "mieter_staatsangehoerigkeit", "mieter_ausweis",
  "mieter_anschrift", "mieter_email", "mieter_telefon", "weitere_bewohner",
] as const;
type Feld = typeof FELDER[number];
const OPTIONAL: Feld[] = ["weitere_bewohner"];

const dmy = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? format(parseISO(iso), "dd.MM.yyyy") : iso);

/**
 * Schritt „Mietvertrag“ (seit 30.11.2026; Angebotsseite und Vertrags-Webapp /vertrag/<token>), Reihenfolge
 * nach Uli (geändert 30.11.2026 nach dem Probedurchgang mit Angi): 1. Angaben eintragen, 2. Passkopie
 * hochladen, 3. ausgefüllten Vertrag prüfen (erst sichtbar, wenn 1 + 2 vollständig; „trotzdem ansehen“
 * möglich), 4. Häkchen, unterschreiben und absenden; danach Anlage Inventarliste (aufklappbar). Text kommt fertig aus der Hausverwaltung (rental-portal getContract) mit Markern ⟦feld⟧
 * für die Mieterangaben. Die Marker werden HIER nur zur Vorschau ersetzt; verbindlich eingesetzt,
 * geprüft (Pflichtfelder, Passkopie, Häkchen) und mit Prüfwert gespeichert wird in rental-portal
 * signContract. Freigabe und PDF mit beiden Unterschriften macht Uli in der Hausverwaltung.
 */
interface OfferContractSignProps {
  token: string;
  data: VertragZurUnterschrift;
  onChanged: () => void;
}

const OfferContractSign = ({ token, data, onChanged }: OfferContractSignProps) => {
  const { t } = useTranslation();
  const sprache = useSprache();
  const unterschrieben = data.sign_status === "signed_by_tenant";
  const [w, setW] = useState<Record<Feld, string>>(() =>
    Object.fromEntries(FELDER.map(f => [f, data.input?.[f] ?? ""])) as Record<Feld, string>);
  const [gelesen, setGelesen] = useState(false);
  const [trotzdem, setTrotzdem] = useState(false);
  const [energie, setEnergie] = useState(false);
  const [unterschrift, setUnterschrift] = useState<string | null>(null);
  const [fortschritt, setFortschritt] = useState<number | null>(null);
  const [sendet, setSendet] = useState(false);
  const [fertig, setFertig] = useState<{ signed_at: string; hash: string } | null>(null);

  const c = data.contract;
  const ausweis = data.id_documents ?? [];
  const fehlt = FELDER.filter(f => !OPTIONAL.includes(f) && !w[f].trim());
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(w.mieter_email.trim());
  /** Angaben + Passkopie vollständig → erst dann erscheint der Vertrag ausgefüllt (Uli/Angi, 30.11.2026). */
  const vorstufeOk = !fehlt.length && emailOk && w.mieter_name.trim().length >= 3 && ausweis.length > 0;
  const bereit = vorstufeOk && gelesen && energie && !!unterschrift;

  /** Marker ⟦feld⟧ zur Vorschau ersetzen; leere Felder hervorgehoben. */
  const vorschau = (text: string) =>
    text.split(/(⟦\w+⟧)/g).map((teil, i) => {
      const m = teil.match(/^⟦(\w+)⟧$/);
      if (!m) return <Fragment key={i}>{teil}</Fragment>;
      const k = m[1] as Feld;
      const v = (w[k] ?? "").trim();
      const anzeige = k === "mieter_geburtsdatum" && v ? dmy(v)
        : k === "weitere_bewohner" && !v ? t("offer.contract.none")
        : v || `[${t(`offer.contract.fields.${k}`)}]`;
      return (
        <mark key={i} className={v || k === "weitere_bewohner" ? "bg-primary/10 rounded px-0.5" : "bg-amber-100 rounded px-0.5"}>
          {anzeige}
        </mark>
      );
    });

  const hochladen = async (file: File) => {
    setFortschritt(0);
    try {
      await unterlageHochladen(token, "id", file, setFortschritt);
      toast({ title: t("offer.app.uploadedTitle"), description: file.name });
      onChanged();
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      toast({
        title: code === "type" ? t("offer.app.wrongType") : code === "size" ? t("offer.app.tooLarge") : t("offer.app.uploadError"),
        description: code === "too_many" ? t("offer.app.tooMany") : undefined,
        variant: "destructive",
      });
    } finally {
      setFortschritt(null);
    }
  };

  const unterschreiben = async () => {
    if (!bereit || !unterschrift) return;
    setSendet(true);
    try {
      const r = await portal<{ ok: boolean; signed_at: string; hash: string }>({
        action: "signContract", token, input: w, signature: unterschrift, checks: { read: gelesen, energy: energie },
      });
      setFertig({ signed_at: r.signed_at, hash: r.hash });
      toast({ title: t("offer.contract.signedTitle") });
      onChanged();
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      toast({
        title: t("offer.errorTitle"),
        description: code === "id_missing" ? t("offer.contract.idMissing")
          : code === "already_signed" ? t("offer.contract.alreadySigned")
          : code === "invalid" ? t("offer.contract.invalid") : t("offer.errorDesc"),
        variant: "destructive",
      });
    } finally {
      setSendet(false);
    }
  };

  if (unterschrieben || fertig) {
    const zeit = fertig?.signed_at ?? data.signed_at;
    return (
      <Card className="border-primary">
        <CardContent className="pt-6 flex gap-3">
          <ShieldCheck className="h-6 w-6 text-primary shrink-0" />
          <div className="space-y-1">
            <div className="font-semibold">{t("offer.contract.doneTitle")}</div>
            <p className="text-sm text-muted-foreground">{t("offer.contract.doneText", { landlord: data.landlord_name ?? "Steinbock Chalets" })}</p>
            {zeit && <p className="text-xs text-muted-foreground">{t("offer.contract.signedAt", { date: format(parseISO(zeit), "dd.MM.yyyy HH:mm") })}</p>}
            {fertig?.hash && <p className="text-[11px] text-muted-foreground break-all">{t("offer.contract.hash")}: {fertig.hash}</p>}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!c) return null;
  const feld = (k: Feld, typ = "text") => (
    <div className={k === "mieter_name" || k === "mieter_anschrift" || k === "weitere_bewohner" ? "sm:col-span-2" : ""}>
      <Label htmlFor={`mv-${k}`}>{t(`offer.contract.fields.${k}`)}{OPTIONAL.includes(k) ? ` (${t("offer.contract.optional")})` : " *"}</Label>
      {k === "mieter_anschrift" ? (
        <Textarea id={`mv-${k}`} rows={2} maxLength={300} value={w[k]} onChange={e => setW(a => ({ ...a, [k]: e.target.value }))} />
      ) : (
        <Input id={`mv-${k}`} type={typ} value={w[k]} maxLength={k === "weitere_bewohner" ? 300 : 160}
          placeholder={k === "weitere_bewohner" ? t("offer.contract.occupantsHint") : undefined}
          onChange={e => setW(a => ({ ...a, [k]: e.target.value }))} />
      )}
    </div>
  );
  const en = sprache === "en";

  return (
    <Card className="border-primary">
      <CardHeader>
        <CardTitle className="text-lg">{t("offer.contract.title")}</CardTitle>
        <CardDescription>{t("offer.contract.intro")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        {/* 1. Angaben */}
        <section className="space-y-3">
          <h3 className="font-semibold">1. {t("offer.contract.stepData")}</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {feld("mieter_name")}
            {feld("mieter_geburtsdatum", "date")}
            {feld("mieter_staatsangehoerigkeit")}
            {feld("mieter_ausweis")}
            {feld("mieter_anschrift")}
            {feld("mieter_email", "email")}
            {feld("mieter_telefon", "tel")}
            {feld("weitere_bewohner")}
          </div>
        </section>

        {/* 2. Passkopie */}
        <section className="space-y-2">
          <h3 className="font-semibold">2. {t("offer.contract.stepId")}</h3>
          <p className="text-sm text-muted-foreground">{t("offer.contract.idText")}</p>
          <Button asChild variant={ausweis.length ? "outline" : "default"} disabled={fortschritt !== null}>
            <label className="cursor-pointer">
              {fortschritt !== null
                ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />{fortschritt} %</>
                : <><Upload className="h-4 w-4 mr-2" />{t("offer.contract.idUpload")}</>}
              <input type="file" className="sr-only" accept="image/*,.pdf,.heic,.heif"
                disabled={fortschritt !== null}
                onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) hochladen(f); }} />
            </label>
          </Button>
          <p className="text-xs text-muted-foreground">{t("offer.app.limits")}</p>
          {ausweis.length > 0 && (
            <ul className="space-y-1 text-sm">
              {ausweis.map((n, i) => (
                <li key={`${n}-${i}`} className="flex items-center gap-2"><Check className="h-4 w-4 text-primary shrink-0" />{n}</li>
              ))}
            </ul>
          )}
        </section>

        {/* 3. Ausgefüllten Vertrag prüfen — erscheint erst, wenn Angaben + Passkopie vollständig sind */}
        <section className="space-y-3">
          <h3 className="font-semibold">3. {t("offer.contract.stepRead")}</h3>
          {!vorstufeOk && !trotzdem ? (
            <div className="rounded-lg border border-dashed bg-muted/40 p-4 text-sm space-y-2">
              <p>{t("offer.contract.readLocked")}</p>
              <Button variant="link" className="h-auto p-0" onClick={() => setTrotzdem(true)}>{t("offer.contract.readAnyway")}</Button>
            </div>
          ) : (
          <div className="rounded-lg border max-h-[32rem] overflow-y-auto p-4 space-y-4 text-sm bg-background">
            <div className="text-center">
              <div className="font-bold">{en ? c.title_en : c.title_de}</div>
              <div className="text-xs text-muted-foreground">{vorschau(c.subtitle)}</div>
            </div>
            {c.sections.map(s => (
              <div key={s.title_de} className="space-y-2">
                <h4 className="font-semibold">{en ? s.title_en : s.title_de}</h4>
                {s.paragraphs.map(p => p.type === "positions" ? (
                  <table key={p.key} className="w-full text-sm">
                    <tbody>
                      {c.positions.map((x, i) => (
                        <tr key={i} className="border-b"><td className="py-1">{en ? x.label_en : x.label_de}</td><td className="py-1 text-right">{euro(Number(x.amount), sprache)}</td></tr>
                      ))}
                      <tr className="font-semibold"><td className="py-1">{t("offer.totalMonth")}</td><td className="py-1 text-right">{euro(Number(c.total), sprache)}</td></tr>
                    </tbody>
                  </table>
                ) : p.type === "receipt" ? (
                  <div key={p.key} className="rounded-md border-2 border-dashed p-3 space-y-1">
                    <p className="font-semibold">{vorschau(en ? p.en : p.de)}</p>
                    <p className="text-xs text-muted-foreground">{t("offer.contract.receiptHint")}</p>
                  </div>
                ) : (
                  <p key={p.key} className="whitespace-pre-line">{vorschau(en ? p.en : p.de)}</p>
                ))}
              </div>
            ))}
          </div>
          )}
        </section>

        {/* 4. Unterschreiben und absenden */}
        <section className="space-y-3">
          <h3 className="font-semibold">4. {t("offer.contract.stepSign")}</h3>
          <label className="flex items-start gap-2.5 text-sm cursor-pointer">
            <Checkbox checked={gelesen} onCheckedChange={v => setGelesen(v === true)} className="mt-0.5" />
            <span>{t("offer.contract.confirmRead")}</span>
          </label>
          {data.energy && (
            <div className="flex gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
              <Zap className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <span>
                <strong>{t("offer.contract.energyTitle")}:</strong>{" "}
                {t("offer.contract.energyValues", {
                  hwb: data.energy.hwb ?? "–", fgee: data.energy.fgee ?? "–", cls: data.energy.class ?? "–",
                  date: data.energy.issued_on ? dmy(data.energy.issued_on) : "–",
                })}
              </span>
            </div>
          )}
          <label className="flex items-start gap-2.5 text-sm cursor-pointer">
            <Checkbox checked={energie} onCheckedChange={v => setEnergie(v === true)} className="mt-0.5" />
            <span>{t("offer.contract.confirmEnergy")}</span>
          </label>
          <SignaturePad onChange={setUnterschrift} texte={{
            hint: t("offer.contract.padHint"), done: t("offer.contract.padDone"),
            clear: t("offer.contract.padClear"), label: t("offer.contract.padLabel"),
          }} />
          {!bereit && (
            <p className="text-xs text-amber-800">
              {t("offer.contract.stillMissing")}{" "}
              {[
                ...(!ausweis.length ? [t("offer.contract.stepId")] : []),
                ...fehlt.map(f => t(`offer.contract.fields.${f}`)),
                ...(w.mieter_email.trim() && !emailOk ? [t("offer.contract.emailInvalid")] : []),
                ...(!gelesen || !energie ? [t("offer.contract.checks")] : []),
                ...(!unterschrift ? [t("offer.contract.signature")] : []),
              ].join(", ")}
            </p>
          )}
          <Button size="lg" disabled={!bereit || sendet} onClick={unterschreiben}>
            {sendet ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileText className="h-4 w-4 mr-2" />}
            {t("offer.contract.signSend")}
          </Button>
          <p className="text-xs text-muted-foreground">{t("offer.contract.legal")}</p>
        </section>

        {/* Anlage: Inventarliste (Anhang 2) — nach der Unterschrift, aufklappbar */}
        {(data.inventory?.length ?? 0) > 0 && (
          <details className="rounded-lg border bg-background p-4 text-sm">
            <summary className="font-semibold cursor-pointer">{t("offer.contract.inventory", { count: data.inventory!.length })}</summary>
            <p className="text-xs text-muted-foreground mt-2 mb-3">{t("offer.contract.annexHint")}</p>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              {Object.entries(
                data.inventory!.reduce<Record<string, { name: string; quantity: number | null }[]>>((acc, i) => {
                  const ort = (i.location ?? "").trim() || t("offer.contract.inventoryOther");
                  (acc[ort] ??= []).push(i);
                  return acc;
                }, {}),
              ).sort(([a], [b]) => a.localeCompare(b)).map(([ort, liste]) => (
                <div key={ort} className="rounded border p-2">
                  <div className="font-semibold mb-1">{ort}</div>
                  <ul className="space-y-0.5">
                    {liste.map((i, n) => <li key={n}>{i.name}{i.quantity ? ` · ${i.quantity}` : ""}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </details>
        )}
      </CardContent>
    </Card>
  );
};

export default OfferContractSign;
