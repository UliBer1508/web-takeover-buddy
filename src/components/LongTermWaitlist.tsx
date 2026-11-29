import { useState } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import {
  BadgeCheck, Clock, Landmark, Users, MessageSquare, Check, BellRing, Video, ListPlus, Send, Loader2, ArrowRight, Mountain,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/hooks/use-toast";
import { externalSupabase } from "@/integrations/external-supabase/client";
import { SelectableHouse, useHouseSelection } from "@/hooks/useHouseSelection";
import { HouseLongTerm } from "@/hooks/useLongTerm";
import { useRentedHouses } from "@/hooks/useRentedHouses";
import { useSprache, lokal, lokalListe } from "@/lib/sprache";

interface LongTermWaitlistProps {
  house: SelectableHouse;
  info: HouseLongTerm | null | undefined;
  /** Klick auf „<anderes Haus> ansehen“. Ohne Angabe wird kein Knopf gezeigt. */
  onShowHouse?: (house: SelectableHouse) => void;
}

interface Formular {
  name: string; email: string; phone: string; moveIn: string;
  persons: string; pets: boolean; message: string;
}

const leer = (): Formular => ({ name: "", email: "", phone: "", moveIn: "", persons: "", pets: false, message: "" });

/**
 * „Chalets auf Zeit“ eines Hauses, das ZUR ZEIT VERMIETET ist (seit 29.11.2026).
 * Wird von LongTermRental.tsx statt der Mietanfrage gezeigt, wenn die Hausverwaltung
 * für das Haus einen Mieter eingetragen hat (hooks/useRentedHouses.ts).
 *
 * - Hinweis „Zur Zeit vermietet“, Angaben zum Haus bleiben sichtbar (keine Preise).
 * - Vormerk-Formular → Hausverwaltung rental_inquiries mit kind = 'waitlist'
 *   (SQL 77). Einzug ist freiwillig.
 * - Andere sichtbare, nicht vermietete Häuser als Alternative („Lieber jetzt schon in
 *   die Berge?“) mit Häkchen „interessiere mich auch für …“ → interested_house_ids.
 *   Kein Sonderfall für ein bestimmtes Haus: es zählt nur, was die Häuser anbieten.
 */
const LongTermWaitlist = ({ house, info, onShowHouse }: LongTermWaitlistProps) => {
  const { t } = useTranslation();
  const sprache = useSprache();
  const { houses } = useHouseSelection();
  const { istVermietet } = useRentedHouses();
  const [werte, setWerte] = useState<Formular>(leer());
  const [auchFuer, setAuchFuer] = useState<string[]>([]);
  const [fehler, setFehler] = useState<Partial<Record<keyof Formular, string>>>({});
  const [sendet, setSendet] = useState(false);
  const [gesendet, setGesendet] = useState(false);

  // Mietdauer wie in LongTermRental.tsx (dieselbe Regel, damit beide gleich anzeigen).
  const minMonate = info?.min_months ?? 6;
  const maxMonate = info?.max_months ?? null;
  const anmeldung = info?.registration_required ?? true;
  const einleitung = lokal(info?.text_de, info?.text_en, sprache);
  const inklusive = lokalListe(info?.included_de, info?.included_en, sprache);
  const heute = format(new Date(), "yyyy-MM-dd");

  const dauerText = maxMonate
    ? t("longTerm.durationRange", { min: minMonate, max: maxMonate })
    : t("longTerm.durationFrom", { min: minMonate });

  // Alternativen: andere sichtbare Häuser, die nicht vermietet sind.
  const alternativen = houses.filter(h => h.id !== house.id && !istVermietet(h));

  const setze = <K extends keyof Formular>(k: K, v: Formular[K]) => {
    setWerte(w => ({ ...w, [k]: v }));
    setFehler(f => ({ ...f, [k]: undefined }));
  };

  const pruefen = () => {
    const f: Partial<Record<keyof Formular, string>> = {};
    if (werte.name.trim().length < 2) f.name = t("longTerm.validation.name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(werte.email.trim())) f.email = t("longTerm.validation.email");
    if (werte.phone.trim().length < 6) f.phone = t("longTerm.validation.phone");
    if (werte.moveIn && werte.moveIn < heute) f.moveIn = t("longTerm.waitlist.validationMoveIn");
    const p = parseInt(werte.persons);
    if (!p || p < 1 || p > house.max_guests) f.persons = t("longTerm.validation.persons", { max: house.max_guests });
    setFehler(f);
    return Object.keys(f).length === 0;
  };

  const absenden = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pruefen()) return;
    if (!house.external_house_id) {
      console.error("Vormerkung: Haus ohne external_house_id", house.id);
      toast({ title: t("longTerm.waitlist.errorTitle"), description: t("longTerm.errorDesc"), variant: "destructive" });
      return;
    }
    const weitere = alternativen
      .filter(h => auchFuer.includes(h.id) && h.external_house_id)
      .map(h => h.external_house_id as string);
    setSendet(true);
    try {
      // Ohne .select(): Gäste dürfen in der Hausverwaltung nur anlegen, nicht lesen.
      const { error } = await (externalSupabase as any).from("rental_inquiries").insert({
        kind: "waitlist",
        house_id: house.external_house_id,
        guest_name: werte.name.trim(),
        guest_email: werte.email.trim(),
        guest_phone: werte.phone.trim(),
        move_in: werte.moveIn || null,
        duration_months: null,
        persons: parseInt(werte.persons),
        purpose: null,
        pets: werte.pets,
        registration_confirmed: false,
        message: werte.message.trim() || null,
        language: sprache,
        interested_house_ids: weitere.length > 0 ? weitere : null,
      });
      if (error) throw error;
      setGesendet(true);
      setWerte(leer());
      setAuchFuer([]);
      toast({ title: t("longTerm.waitlist.successTitle"), description: t("longTerm.waitlist.successDesc") });
    } catch (err) {
      console.error("Vormerkung fehlgeschlagen:", err);
      toast({ title: t("longTerm.waitlist.errorTitle"), description: t("longTerm.errorDesc"), variant: "destructive" });
    } finally {
      setSendet(false);
    }
  };

  const schritte = [
    { icon: ListPlus, key: "register" },
    { icon: BellRing, key: "notify" },
    { icon: Video, key: "offer" },
  ];

  const fehlerText = (k: keyof Formular) =>
    fehler[k] ? <p className="text-sm font-medium text-destructive mt-1">{fehler[k]}</p> : null;

  return (
    <section id="wohnen-auf-zeit" className="py-16 md:py-24 bg-background">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 h-8 px-4 rounded-full bg-primary text-primary-foreground text-sm font-semibold mb-4 shadow">
            <BadgeCheck className="h-4 w-4" />
            {t("longTerm.waitlist.badge")}
          </span>
          <h2 className="text-3xl md:text-4xl font-bold mb-3">{t("longTerm.waitlist.title")}</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {t("longTerm.waitlist.subtitle", { house: house.name })}
          </p>
        </div>

        <div className="grid lg:grid-cols-5 gap-8">
          {/* Angaben */}
          <div className="lg:col-span-2 space-y-6">
            {einleitung && (
              <div className="space-y-3 text-muted-foreground leading-relaxed">
                {einleitung.split(/\n\s*\n/).map((absatz, i) => <p key={i}>{absatz}</p>)}
              </div>
            )}

            <Card>
              <CardContent className="pt-6 space-y-3">
                <Zeile icon={BadgeCheck} label={t("longTerm.waitlist.status")} wert={t("longTerm.waitlist.statusRented")} />
                <Zeile icon={Clock} label={t("longTerm.duration")} wert={dauerText} />
                <Zeile icon={Users} label={t("longTerm.maxPersons")} wert={String(house.max_guests)} />
                {anmeldung && (
                  <Zeile icon={Landmark} label={t("longTerm.registration")} wert={t("longTerm.registrationRequired")} />
                )}
                <div className="rounded-lg bg-muted/60 px-3 py-2.5 text-sm">
                  <span className="font-semibold">{t("longTerm.rent")}:</span>{" "}
                  {t("longTerm.rentAfterViewing")}
                </div>
              </CardContent>
            </Card>

            {inklusive.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2">{t("longTerm.included")}</h3>
                <ul className="grid sm:grid-cols-2 gap-1.5">
                  {inklusive.map(punkt => (
                    <li key={punkt} className="flex items-start gap-2 text-sm">
                      <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      {punkt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h3 className="font-semibold mb-3">{t("longTerm.waitlist.processTitle")}</h3>
              <ol className="space-y-3">
                {schritte.map(({ icon: Icon, key }, i) => (
                  <li key={key} className="flex gap-3">
                    <span className="flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground text-sm font-bold shrink-0">
                      {i + 1}
                    </span>
                    <div>
                      <div className="font-medium flex items-center gap-1.5">
                        <Icon className="h-4 w-4 text-primary" />
                        {t(`longTerm.waitlist.steps.${key}.title`)}
                      </div>
                      <p className="text-sm text-muted-foreground">{t(`longTerm.waitlist.steps.${key}.text`)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Vormerkung + Alternativen */}
          <div className="lg:col-span-3 space-y-6">
            <Card className="shadow-xl">
              <CardHeader>
                <CardTitle>{t("longTerm.waitlist.formTitle")}</CardTitle>
                <CardDescription>
                  <span className="block font-medium text-foreground">{house.name}</span>
                  <span className="block mt-1">{t("longTerm.waitlist.formDescription")}</span>
                </CardDescription>
              </CardHeader>
              <CardContent>
                {gesendet ? (
                  <div className="text-center py-10 space-y-3">
                    <Check className="h-10 w-10 text-primary mx-auto" />
                    <p className="font-semibold">{t("longTerm.waitlist.successTitle")}</p>
                    <p className="text-muted-foreground">{t("longTerm.waitlist.successDesc")}</p>
                    <Button variant="outline" onClick={() => setGesendet(false)}>{t("longTerm.waitlist.another")}</Button>
                  </div>
                ) : (
                  <form onSubmit={absenden} noValidate className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <Label htmlFor="wl-name">{t("booking.name")}</Label>
                        <Input id="wl-name" value={werte.name} maxLength={100} autoComplete="name"
                          onChange={e => setze("name", e.target.value)} />
                        {fehlerText("name")}
                      </div>
                      <div>
                        <Label htmlFor="wl-email">{t("booking.email")}</Label>
                        <Input id="wl-email" type="email" value={werte.email} maxLength={255} autoComplete="email"
                          onChange={e => setze("email", e.target.value)} />
                        {fehlerText("email")}
                      </div>
                      <div>
                        <Label htmlFor="wl-phone">{t("booking.phone")}</Label>
                        <Input id="wl-phone" type="tel" value={werte.phone} maxLength={40} autoComplete="tel"
                          onChange={e => setze("phone", e.target.value)} />
                        {fehlerText("phone")}
                      </div>
                      <div>
                        <Label htmlFor="wl-move-in">{t("longTerm.waitlist.moveIn")}</Label>
                        <Input id="wl-move-in" type="date" min={heute} value={werte.moveIn}
                          onChange={e => setze("moveIn", e.target.value)} />
                        {fehlerText("moveIn")}
                      </div>
                      <div>
                        <Label htmlFor="wl-persons">{t("longTerm.persons")}</Label>
                        <Input id="wl-persons" type="number" min={1} max={house.max_guests} value={werte.persons}
                          onChange={e => setze("persons", e.target.value)} />
                        {fehlerText("persons")}
                      </div>
                      <div className="sm:col-span-2">
                        <Label htmlFor="wl-message" className="flex items-center gap-1.5">
                          <MessageSquare className="h-4 w-4" />
                          {t("booking.message")}
                        </Label>
                        <Textarea id="wl-message" rows={3} value={werte.message} maxLength={2000}
                          onChange={e => setze("message", e.target.value)} />
                      </div>
                    </div>

                    <div className="space-y-3 rounded-lg border p-3">
                      <label className="flex items-start gap-2.5 text-sm cursor-pointer">
                        <Checkbox checked={werte.pets} onCheckedChange={v => setze("pets", v === true)} className="mt-0.5" />
                        {t("longTerm.pets")}
                      </label>
                      {alternativen.map(h => (
                        <label key={h.id} className="flex items-start gap-2.5 text-sm cursor-pointer">
                          <Checkbox
                            checked={auchFuer.includes(h.id)}
                            onCheckedChange={v => setAuchFuer(a => (v === true ? [...a, h.id] : a.filter(x => x !== h.id)))}
                            className="mt-0.5"
                          />
                          {t("longTerm.waitlist.alsoInterested", { house: h.name })}
                        </label>
                      ))}
                    </div>

                    <Button type="submit" size="lg" className="w-full" disabled={sendet}>
                      {sendet ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                      {sendet ? t("booking.submitting") : t("longTerm.waitlist.submit")}
                    </Button>
                    <p className="text-xs text-muted-foreground text-center">{t("longTerm.waitlist.noObligation")}</p>
                  </form>
                )}
              </CardContent>
            </Card>

            {alternativen.length > 0 && (
              <div className="rounded-2xl border-2 border-primary/30 bg-secondary/60 p-5 space-y-4">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <Mountain className="h-5 w-5 text-primary" />
                  {t("longTerm.waitlist.alsoTitle")}
                </h3>
                {alternativen.map(h => (
                  <div key={h.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-sm">
                      {h.offer_long_term
                        ? t("longTerm.waitlist.alsoLongTerm", { house: h.name })
                        : t("longTerm.waitlist.alsoShortTerm", { house: h.name })}
                    </p>
                    {onShowHouse && (
                      <Button variant="outline" className="shrink-0" onClick={() => onShowHouse(h)}>
                        {t("longTerm.waitlist.alsoView", { house: h.name })}
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

/** Eine Angabenzeile (Symbol, Bezeichnung, Wert) — auch von LongTermRental benutzt. */
export const Zeile = ({ icon: Icon, label, wert }: { icon: typeof Clock; label: string; wert: string }) => (
  <div className="flex items-start gap-3 text-sm">
    <Icon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
    <span className="text-muted-foreground min-w-[8rem]">{label}</span>
    <span className="font-medium">{wert}</span>
  </div>
);

export default LongTermWaitlist;
