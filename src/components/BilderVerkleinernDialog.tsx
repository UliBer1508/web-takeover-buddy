import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { altbilderUmrechnen, AltbildFortschritt } from "@/lib/bilder";

const mb = (b: number) => `${(b / 1024 / 1024).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB`;

/**
 * Admin: alle vorhandenen Bilder einmalig verkleinern (30.11.2026, lib/bilder.ts).
 * Neue Uploads werden ohnehin verkleinert — das hier ist für den Altbestand.
 * Kann gefahrlos mehrmals laufen: bereits umgerechnete Bilder werden übersprungen.
 */
const BilderVerkleinernDialog = ({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) => {
  const queryClient = useQueryClient();
  const [laeuft, setLaeuft] = useState(false);
  const [stand, setStand] = useState<AltbildFortschritt | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const abbrechen = useRef(false);

  const starten = async () => {
    abbrechen.current = false;
    setLaeuft(true);
    setFehler(null);
    setStand(null);
    try {
      await altbilderUmrechnen(setStand, () => abbrechen.current);
    } catch (e: any) {
      setFehler(e?.message ?? String(e));
    } finally {
      setLaeuft(false);
      queryClient.invalidateQueries();
    }
  };

  const fertig = stand && !laeuft;

  return (
    <Dialog open={open} onOpenChange={o => { if (!laeuft) onOpenChange(o); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Bilder verkleinern</DialogTitle>
          <DialogDescription>
            Rechnet alle Bilder der Website (Galerie, Über uns, Skigebiete, Anfahrt), die noch in
            Originalgröße gespeichert sind, auf höchstens 2400 px um und legt für die Galerie
            zusätzlich Vorschaubilder an. Die Originale bleiben im Speicher liegen, es wird nichts
            gelöscht. Das Fenster während des Laufs bitte offen lassen.
          </DialogDescription>
        </DialogHeader>

        {stand && (
          <div className="space-y-2 text-sm">
            <Progress value={stand.gesamt ? (stand.fertig / stand.gesamt) * 100 : 100} />
            <p>
              {stand.gesamt === 0
                ? "Alle Bilder sind bereits verkleinert."
                : `${stand.fertig} von ${stand.gesamt} Bildern bearbeitet`}
            </p>
            {stand.vorherBytes > 0 && (
              <p className="text-muted-foreground">
                Vorher {mb(stand.vorherBytes)} → jetzt {mb(stand.nachherBytes)}
              </p>
            )}
            {stand.fehler.length > 0 && (
              <div className="rounded-md border border-destructive/40 bg-destructive/5 p-2 max-h-40 overflow-auto">
                <p className="font-medium text-destructive mb-1">{stand.fehler.length} Bilder nicht verkleinert:</p>
                {stand.fehler.map(f => <p key={f} className="text-xs break-all">{f}</p>)}
              </div>
            )}
          </div>
        )}
        {fehler && <p className="text-sm text-destructive">{fehler}</p>}

        <DialogFooter>
          {laeuft ? (
            <Button variant="outline" onClick={() => { abbrechen.current = true; }}>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Abbrechen
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Schließen</Button>
              <Button onClick={starten}>{fertig ? "Nochmal prüfen" : "Starten"}</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BilderVerkleinernDialog;
