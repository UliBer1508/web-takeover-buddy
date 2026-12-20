import { useState, useEffect } from "react";
import { Menu, X, LogOut, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { useNavigate, useLocation } from "react-router-dom";
import LanguageSwitcher from "./LanguageSwitcher";
import { useAuth } from "@/hooks/useAuth";
import { useAboutUs, aboutUsText } from "@/hooks/useAboutUs";
import { useSprache } from "@/lib/sprache";
import { useHouseSelection } from "@/hooks/useHouseSelection";
import { useAnfrageBeschriftung, zumAnfrageZiel, AnfrageZielId } from "@/lib/anfrageZiel";

const Navigation = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, signOut } = useAuth();
  const sprache = useSprache();
  // „Über uns“ nur, wenn der Abschnitt Inhalt hat (public.about_us)
  const { data: ueberUns } = useAboutUs();
  const hatUeberUns = !!aboutUsText(ueberUns, sprache);
  const [scrollPosition, setScrollPosition] = useState(false);
  // „Jetzt buchen“ oder „Anfrage senden“ — je nachdem, was die Häuser anbieten (lib/anfrageZiel.ts)
  const { houses } = useHouseSelection();
  const anfrage = useAnfrageBeschriftung(houses);

  // Auf der Startseite liegt oben ein dunkles Hero-Bild, dort ist die
  // Navigation zunaechst transparent mit weisser Schrift. Unterseiten haben
  // einen hellen Hintergrund - dort muss sie von Anfang an deckend sein,
  // sonst ist das Menue unlesbar.
  const istStartseite = location.pathname === "/";
  const isScrolled = scrollPosition || !istStartseite;
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrollPosition(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
      setIsMobileMenuOpen(false);
    }
  };

  // Links mit `id` scrollen zu einem Abschnitt der Startseite, Links mit `path`
  // fuehren auf eine eigene Seite. "Unsere Chalets" gibt es nur, wenn der
  // Abschnitt existiert - bei einem Haus wird er nicht gerendert.
  // „Über uns“ = Gastgeber-Abschnitt (#ueber-uns), NICHT die Hausbeschreibung (#about).
  const navLinks: { label: string; id?: string; path?: string }[] = [
    { label: t("navigation.home"), id: "hero" },
    { label: t("navigation.chalets", "Unsere Chalets"), id: "chalets" },
    ...(hatUeberUns ? [{ label: t("navigation.about"), id: "ueber-uns" }] : []),
    { label: t("navigation.features"), id: "features" },
    { label: t("navigation.gallery"), id: "galerie" },
    ...(houses.some(h => h.offer_long_term)
      ? [{ label: t("navigation.longTerm"), path: "/chalets-auf-zeit" }]
      : []),
    { label: t("navigation.directions"), path: "/anfahrt" },
    { label: anfrage.menue, id: anfrage.ziel },
    { label: t("navigation.contact"), id: "footer" },
  ];

  // Abschnitts-Links funktionieren nur auf der Startseite. Von einer Unterseite
  // aus wird zuerst dorthin gewechselt. Fehlt der Abschnitt (etwa "chalets" bei
  // nur einem Haus), wird zum Seitenanfang gescrollt statt ins Leere.
  const handleNavClick = (link: { id?: string; path?: string }) => {
    setIsMobileMenuOpen(false);
    if (link.path) {
      navigate(link.path);
      window.scrollTo({ top: 0 });
      return;
    }
    if (!link.id) return;
    // Buchen / Anfrage: die Startseite wählt ein passendes Haus und scrollt selbst.
    if (link.id === "booking" || link.id === "wohnen-auf-zeit") {
      // Auf /chalets-auf-zeit steht die Mietanfrage auf der Seite selbst.
      const hier = link.id === "wohnen-auf-zeit" ? document.getElementById(link.id) : null;
      if (hier && window.location.pathname !== "/") {
        hier.scrollIntoView({ behavior: "smooth" });
        return;
      }
      if (window.location.pathname !== "/") {
        navigate("/", { state: { anfrageZiel: link.id } });
      } else {
        zumAnfrageZiel(link.id as AnfrageZielId);
      }
      return;
    }
    if (window.location.pathname !== "/") {
      navigate("/#" + link.id);
      return;
    }
    if (!document.getElementById(link.id)) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    scrollToSection(link.id);
  };

  return (
    <>
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled
            ? "bg-background/95 backdrop-blur-md shadow-md"
            : "bg-transparent"
        }`}
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 md:h-20">
            <button
              onClick={() => handleNavClick({ id: "hero" })}
              className={`flex items-center gap-2 text-xl md:text-2xl font-bold transition-colors ${
                isScrolled ? "text-foreground hover:text-primary" : "text-white hover:text-white/80"
              }`}
            >
              {/* Firmenlogo (Steinbock mit Blume), freigestellt – 20.12.2026 */}
              <img src="/steinbock-logo.png" alt="" className="h-10 w-10 md:h-12 md:w-12 object-contain drop-shadow" />
              Steinbock Chalets
            </button>

            {/* Desktop Navigation */}
            <div className="hidden lg:flex items-center gap-6">
              {navLinks.map((link) => (
                <button
                  key={link.id ?? link.path}
                  onClick={() => handleNavClick(link)}
                  className={`text-sm font-medium transition-colors relative group ${
                    isScrolled ? "text-foreground hover:text-primary" : "text-white hover:text-white/80"
                  }`}
                >
                  {link.label}
                  <span className={`absolute bottom-0 left-0 w-0 h-0.5 transition-all duration-300 group-hover:w-full ${
                    isScrolled ? "bg-primary" : "bg-white"
                  }`} />
                </button>
              ))}
              <LanguageSwitcher isScrolled={isScrolled} />
              {isAuthenticated ? (
                <Button
                  onClick={signOut}
                  variant="outline"
                  size="sm"
                  className={isScrolled ? "" : "border-white/50 text-white hover:bg-white/10"}
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  {t("auth.logout")}
                </Button>
              ) : (
                <Button
                  onClick={() => navigate("/admin")}
                  variant="ghost"
                  size="sm"
                  className={isScrolled ? "" : "text-white hover:bg-white/10"}
                >
                  <Lock className="w-4 h-4 mr-2" />
                  {t("auth.admin")}
                </Button>
              )}
              <Button
                onClick={() => handleNavClick({ id: anfrage.ziel })}
                className="bg-primary hover:bg-primary/90"
              >
                {anfrage.knopf}
              </Button>
            </div>

            {/* Mobile Menu Button */}
            <div className="flex items-center gap-4 lg:hidden">
              <LanguageSwitcher isScrolled={isScrolled} />
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label={t("navigation.openMenu")}
                className={`transition-colors ${isScrolled ? "text-foreground" : "text-white"}`}
              >
                {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-40 bg-background/98 backdrop-blur-lg lg:hidden overflow-y-auto">
          <div className="flex flex-col items-center justify-center min-h-full gap-6 py-24">
            {navLinks.map((link) => (
              <button
                key={link.id ?? link.path}
                onClick={() => handleNavClick(link)}
                className="text-2xl font-medium text-foreground hover:text-primary transition-colors"
              >
                {link.label}
              </button>
            ))}
            <Button
              onClick={() => handleNavClick({ id: anfrage.ziel })}
              size="lg"
              className="bg-primary hover:bg-primary/90 mt-4"
            >
              {anfrage.knopf}
            </Button>
            {isAuthenticated ? (
              <Button
                onClick={signOut}
                variant="outline"
                size="lg"
                className="mt-2"
              >
                <LogOut className="w-4 h-4 mr-2" />
                {t("auth.logout")}
              </Button>
            ) : (
              <Button
                onClick={() => {
                  navigate("/admin");
                  setIsMobileMenuOpen(false);
                }}
                variant="ghost"
                size="lg"
                className="mt-2"
              >
                <Lock className="w-4 h-4 mr-2" />
                {t("auth.admin")}
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default Navigation;
