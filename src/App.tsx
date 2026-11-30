import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Auth from "./pages/Auth";
import RegionIndex from "./pages/RegionIndex";
import Anfahrt from "./pages/Anfahrt";
import RegionArticle from "./pages/RegionArticle";
import Impressum from "./pages/Impressum";
import Datenschutz from "./pages/Datenschutz";
import AGB from "./pages/AGB";
import Angebot from "./pages/Angebot";
import ChaletsAufZeit from "./pages/ChaletsAufZeit";
import Vertrag from "./pages/Vertrag";
import InstallPrompt from "./components/InstallPrompt";

const queryClient = new QueryClient();

/** Kein Installationshinweis in der Vertrags-Webapp (der Mieter soll nur unterschreiben). */
const InstallPromptAusserVertrag = () => {
  const { pathname } = useLocation();
  return /^\/(vertrag|contract)\//.test(pathname) ? null : <InstallPrompt />;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/galerie" element={<Index initialGalleryView="photos" startAtGallery />} />
          <Route path="/galerie/info" element={<Index initialGalleryView="info" startAtGallery />} />
          <Route path="/gallery" element={<Index initialGalleryView="photos" startAtGallery />} />
          <Route path="/gallery/info" element={<Index initialGalleryView="info" startAtGallery />} />
          <Route path="/anfahrt" element={<Anfahrt />} />
          <Route path="/anfahrt/:slug" element={<Anfahrt />} />
          <Route path="/directions" element={<Anfahrt />} />
          <Route path="/directions/:slug" element={<Anfahrt />} />
          <Route path="/region" element={<RegionIndex />} />
          <Route path="/region/:slug" element={<RegionArticle />} />
          <Route path="/admin" element={<Auth />} />
          <Route path="/impressum" element={<Impressum />} />
          <Route path="/datenschutz" element={<Datenschutz />} />
          <Route path="/agb" element={<AGB />} />
          {/* Langzeitmiete als eigene Seite (seit 22.11.2026) */}
          <Route path="/chalets-auf-zeit" element={<ChaletsAufZeit />} />
          <Route path="/long-stay-chalets" element={<ChaletsAufZeit />} />
          {/* Persönliches Angebot Wohnen auf Zeit (Link nur für den jeweiligen Kunden) */}
          <Route path="/angebot/:token" element={<Angebot />} />
          <Route path="/offer/:token" element={<Angebot />} />
          {/* Eigenständige Vertrags-Webapp: direkt zur Unterschrift, ohne Menü/Fußzeile (seit 30.11.2026) */}
          <Route path="/vertrag/:token" element={<Vertrag />} />
          <Route path="/contract/:token" element={<Vertrag />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        <InstallPromptAusserVertrag />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
