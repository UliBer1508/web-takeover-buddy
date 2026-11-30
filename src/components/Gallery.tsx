import { useState, useCallback, lazy, Suspense } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ChevronLeft, ChevronRight, X, Trash2, Star, StarOff, Plus, Loader2, ImageOff, GripVertical, Pencil, Image as ImageIcon, Info, Map } from "lucide-react";
// VisuallyHidden import removed; using sr-only utility instead
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
const ImageUploadDialog = lazy(() => import("./ImageUploadDialog"));
const ImageEditDialog = lazy(() => import("./ImageEditDialog"));
import InfoGallery from "./InfoGallery";
import { Badge } from "@/components/ui/badge";
import { useAdmin } from "@/hooks/useAdmin";
import { useTranslation } from "react-i18next";
import { vorschauUrl } from "@/lib/bilder";

interface GalleryImage {
  id: string;
  url: string;
  title: string;
  title_en: string | null;
  category_id: string | null;
  season_id: string;
  house_id: string | null;
  is_hero: boolean;
  sort_order: number;
  category?: { id: string; name: string; display_name: string } | null;
  season?: { id: string; name: string; display_name: string };
}

interface Season {
  id: string;
  name: string;
  display_name: string;
  sort_order: number;
}

interface GalleryProps {
  houseId?: string | null;
  initialView?: "photos" | "info";
}

const Gallery = ({ houseId, initialView = "photos" }: GalleryProps) => {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { isAdmin } = useAdmin();
  const canEdit = isAdmin;

  // Helper function to get translated category name with fallback
  const getCategoryName = (category: { name: string; display_name: string }) => {
    const translated = t(`gallery.categories.${category.name}`);
    return translated.startsWith('gallery.categories.') ? category.display_name : translated;
  };

  // Helper function to get translated season name with fallback
  const getSeasonName = (season: { name: string; display_name: string }) => {
    const translated = t(`gallery.seasons.${season.name}`);
    return translated.startsWith('gallery.seasons.') ? season.display_name : translated;
  };

  // Helper function to get image title based on current language
  const getImageTitle = (image: GalleryImage) => {
    const currentLang = i18n.language;
    if (currentLang === 'en' && image.title_en) {
      return image.title_en;
    }
    return image.title;
  };
  
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
  const [imageToDelete, setImageToDelete] = useState<GalleryImage | null>(null);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [activeSeasonId, setActiveSeasonId] = useState<string | null>(null);
  const [draggedImage, setDraggedImage] = useState<GalleryImage | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [imageToEdit, setImageToEdit] = useState<GalleryImage | null>(null);
  const [view, setView] = useState<"photos" | "info">(initialView);

  // Fetch seasons from database
  const { data: seasons = [] } = useQuery({
    queryKey: ['seasons'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('seasons')
        .select('*')
        .order('sort_order', { ascending: true });
      
      if (error) throw error;
      return data as Season[];
    },
  });

  // Fetch images with category and season joins
  const { data: images = [], isLoading } = useQuery({
    queryKey: ['gallery-images', houseId],
    queryFn: async () => {
      let query = supabase
        .from('gallery_images')
        .select(`
          *,
          category:categories(id, name, display_name),
          season:seasons(id, name, display_name)
        `)
        .order('sort_order', { ascending: true });
      
      if (houseId) {
        query = query.eq('house_id', houseId);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as GalleryImage[];
    },
  });

  // Get the "all" season ID for default filter
  const allSeasonId = seasons.find(s => s.name === 'all')?.id;

  // Filter images by season
  const filteredImages = !activeSeasonId || activeSeasonId === allSeasonId
    ? images 
    : images.filter((img) => img.season_id === activeSeasonId);

  // Set hero mutation
  const setHeroMutation = useMutation({
    mutationFn: async (image: GalleryImage) => {
      // Die Hero-Markierung nur INNERHALB dieses Hauses zuruecksetzen. Wuerde
      // sie global geloescht, haette immer nur ein Haus ein Titelbild und das
      // andere verloere seines bei jeder Aenderung.
      let unsetQuery = supabase
        .from('gallery_images')
        .update({ is_hero: false })
        .eq('is_hero', true);

      if (image.house_id) {
        unsetQuery = unsetQuery.eq('house_id', image.house_id);
      } else {
        unsetQuery = unsetQuery.is('house_id', null);
      }
      await unsetQuery;

      // Then set the new hero
      const { error } = await supabase
        .from('gallery_images')
        .update({ is_hero: true })
        .eq('id', image.id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery-images'] });
      queryClient.invalidateQueries({ queryKey: ['hero-image'] });
      toast({
        title: `⭐ ${t('gallery.heroUpdated')}`,
        description: t('gallery.heroUpdatedDesc'),
      });
    },
    onError: (error: any) => {
      toast({
        title: t('common.error'),
        description: error.message || t('gallery.deleteError'),
        variant: "destructive",
      });
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (image: GalleryImage) => {
      // Extract filename from URL
      const urlParts = image.url.split('/');
      const fileName = urlParts[urlParts.length - 1];

      // Delete from storage
      await supabase.storage
        .from('gallery')
        .remove([fileName]);

      // Delete from database
      const { error: dbError } = await supabase
        .from('gallery_images')
        .delete()
        .eq('id', image.id);
      
      if (dbError) throw dbError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery-images'] });
      queryClient.invalidateQueries({ queryKey: ['hero-image'] });
      toast({
        title: `✓ ${t('gallery.imageDeleted')}`,
        description: t('gallery.imageDeletedDesc'),
      });
      setImageToDelete(null);
    },
    onError: (error: any) => {
      toast({
        title: t('common.error'),
        description: error.message || t('gallery.deleteError'),
        variant: "destructive",
      });
      setImageToDelete(null);
    },
  });

  // Reorder mutation
  const reorderMutation = useMutation({
    mutationFn: async (reorderedImages: GalleryImage[]) => {
      const updates = reorderedImages.map((img, index) => ({
        id: img.id,
        sort_order: index,
      }));

      for (const update of updates) {
        const { error } = await supabase
          .from('gallery_images')
          .update({ sort_order: update.sort_order })
          .eq('id', update.id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery-images'] });
      toast({
        title: t('gallery.orderUpdated'),
        description: t('gallery.orderUpdatedDesc'),
      });
    },
    onError: (error: any) => {
      toast({
        title: t('common.error'),
        description: error.message || t('gallery.deleteError'),
        variant: "destructive",
      });
    },
  });

  const handleSetHero = (image: GalleryImage) => {
    setHeroMutation.mutate(image);
  };

  const confirmDelete = (image: GalleryImage) => {
    if (image.is_hero) {
      toast({
        title: `⚠️ ${t('common.error')}`,
        description: t('gallery.deleteError'),
        variant: "destructive",
      });
      return;
    }
    
    setImageToDelete(image);
  };

  const handleDelete = () => {
    if (imageToDelete) {
      deleteMutation.mutate(imageToDelete);
    }
  };

  // Drag and Drop handlers
  const handleDragStart = useCallback((e: React.DragEvent, image: GalleryImage) => {
    setDraggedImage(image);
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, image: GalleryImage) => {
    e.preventDefault();
    if (draggedImage && draggedImage.id !== image.id) {
      setDragOverId(image.id);
    }
  }, [draggedImage]);

  const handleDragLeave = useCallback(() => {
    setDragOverId(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, targetImage: GalleryImage) => {
    e.preventDefault();
    setDragOverId(null);

    if (!draggedImage || draggedImage.id === targetImage.id) {
      setDraggedImage(null);
      return;
    }

    const currentImages = [...images];
    const draggedIndex = currentImages.findIndex(img => img.id === draggedImage.id);
    const targetIndex = currentImages.findIndex(img => img.id === targetImage.id);

    if (draggedIndex === -1 || targetIndex === -1) {
      setDraggedImage(null);
      return;
    }

    // Remove dragged item and insert at target position
    const [removed] = currentImages.splice(draggedIndex, 1);
    currentImages.splice(targetIndex, 0, removed);

    // Update sort_order
    reorderMutation.mutate(currentImages);
    setDraggedImage(null);
  }, [draggedImage, images, reorderMutation]);

  const handleDragEnd = useCallback(() => {
    setDraggedImage(null);
    setDragOverId(null);
  }, []);

  const openLightbox = (index: number) => {
    setSelectedImageIndex(index);
  };

  const closeLightbox = () => {
    setSelectedImageIndex(null);
  };

  const goToPrevious = () => {
    if (selectedImageIndex !== null) {
      setSelectedImageIndex((selectedImageIndex - 1 + filteredImages.length) % filteredImages.length);
    }
  };

  const goToNext = () => {
    if (selectedImageIndex !== null) {
      setSelectedImageIndex((selectedImageIndex + 1) % filteredImages.length);
    }
  };

  // Count images per season
  const getSeasonCount = (seasonId: string) => {
    const season = seasons.find(s => s.id === seasonId);
    if (season?.name === "all") return images.length;
    return images.filter((img) => img.season_id === seasonId).length;
  };

  if (isLoading) {
    return (
      <section id="galerie" className="py-20 bg-background">
        <div className="container mx-auto px-4 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </section>
    );
  }

  return (
    <section id="galerie" className="py-20 bg-background">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12 animate-fade-in">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">{t('gallery.title')}</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {t('gallery.subtitle')}
          </p>
        </div>

        {/* View Toggle: Hausbilder vs Erlebnisse.
            Der Erlebnisse-Bereich wird leicht uebersehen, weil aus der
            Beschriftung nicht hervorgeht, was dahintersteckt. Deshalb eigene
            Farbe, Signalpunkt und eine erklaerende Zeile - alles nur, solange
            der Bereich noch nicht geoeffnet wurde. */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row justify-center gap-2 max-w-sm sm:max-w-none mx-auto">
            <Button
              variant={view === "photos" ? "default" : "outline"}
              size="sm"
              onClick={() => setView("photos")}
              className="gap-2"
            >
              <ImageIcon className="h-4 w-4" />
              {t("gallery.viewToggle.photos")}
            </Button>
            <Button
              size="sm"
              onClick={() => setView("info")}
              className="gap-2 relative bg-primary hover:bg-primary/90 text-primary-foreground font-medium"
            >
              <Map className="h-4 w-4" />
              {t("gallery.viewToggle.info")}
              {view !== "info" && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-leaf ring-2 ring-background"
                />
              )}
            </Button>
          </div>
          {view !== "info" && (
            <p className="text-center text-sm font-medium text-primary mt-3 max-w-md mx-auto">
              {t("gallery.viewToggle.infoHint")}
            </p>
          )}
        </div>

        {view === "photos" && (
          <div className="animate-fade-in">
        {/* Season Filter Tabs */}
        <div className="flex flex-wrap justify-center gap-2 mb-6">
          {seasons.map((season) => {
            const count = getSeasonCount(season.id);
            const isActive = activeSeasonId === season.id || (!activeSeasonId && season.name === 'all');
            return (
              <Button
                key={season.id}
                variant={isActive ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveSeasonId(season.id)}
                className="gap-2"
              >
                {getSeasonName(season)}
                <Badge variant="secondary" className="ml-1 text-xs">
                  {count}
                </Badge>
              </Button>
            );
          })}
        </div>

        {/* Upload Button - nur für Bearbeiter sichtbar */}
        {canEdit && (
          <div className="flex justify-end mb-6">
            <Button onClick={() => setUploadDialogOpen(true)} variant="outline">
              <Plus className="mr-2 h-4 w-4" />
              {t('gallery.addImages')}
            </Button>
          </div>
        )}

        {/* Empty State */}
        {filteredImages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <ImageOff className="h-16 w-16 mb-4" />
            <p className="text-lg">
              {!activeSeasonId || activeSeasonId === allSeasonId
                ? t('gallery.noImages')
                : t('gallery.noImagesForSeason', { season: getSeasonName(seasons.find(s => s.id === activeSeasonId)!) })
              }
            </p>
            <p className="text-sm">{t('gallery.uploadHint')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredImages.map((image, index) => (
              <div
                key={image.id}
                draggable={canEdit}
                onDragStart={canEdit ? (e) => handleDragStart(e, image) : undefined}
                onDragOver={canEdit ? (e) => handleDragOver(e, image) : undefined}
                onDragLeave={canEdit ? handleDragLeave : undefined}
                onDrop={canEdit ? (e) => handleDrop(e, image) : undefined}
                onDragEnd={canEdit ? handleDragEnd : undefined}
                className={`
                  group relative overflow-hidden rounded-lg cursor-pointer aspect-[4/3] animate-fade-in-up transition-all
                  ${draggedImage?.id === image.id ? 'opacity-50 scale-95' : ''}
                  ${dragOverId === image.id ? 'ring-2 ring-primary ring-offset-2' : ''}
                `}
                style={{ animationDelay: `${Math.min(index, 10) * 0.1}s` }}
                onClick={() => openLightbox(index)}
              >
                <img
                  src={vorschauUrl(image.url)}
                  alt={image.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  draggable={false}
                />
                
                {/* Drag Handle - nur für Bearbeiter sichtbar */}
                {canEdit && (
                  <div className="absolute top-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                    <div className="bg-black/60 backdrop-blur-sm px-2 py-1 rounded-full">
                      <GripVertical className="w-4 h-4 text-white" />
                    </div>
                  </div>
                )}

                {/* Icon Overlay - nur für Bearbeiter sichtbar */}
                {canEdit && (
                  <div className="absolute top-2 left-2 right-2 flex justify-between opacity-0 md:group-hover:opacity-100 opacity-100 md:opacity-0 transition-opacity z-10">
                    {/* Star Icon */}
                    <button 
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        handleSetHero(image); 
                      }}
                      className="bg-black/60 hover:bg-black/80 backdrop-blur-sm p-2 rounded-full transition-all min-h-[44px] min-w-[44px] flex items-center justify-center"
                      aria-label={t('gallery.ariaSetHero')}
                      disabled={setHeroMutation.isPending}
                    >
                      {image.is_hero ? (
                        <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                      ) : (
                        <StarOff className="w-5 h-5 text-white" />
                      )}
                    </button>
                    
                    <div className="flex gap-2">
                      {/* Edit Icon */}
                      <button 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          setImageToEdit(image); 
                        }}
                        className="bg-black/60 hover:bg-black/80 backdrop-blur-sm p-2 rounded-full transition-all min-h-[44px] min-w-[44px] flex items-center justify-center"
                        aria-label={t('gallery.ariaEditImage')}
                      >
                        <Pencil className="w-5 h-5 text-white" />
                      </button>
                      
                      {/* Trash Icon */}
                      <button 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          confirmDelete(image); 
                        }}
                        className="bg-black/60 hover:bg-red-600/80 backdrop-blur-sm p-2 rounded-full transition-all min-h-[44px] min-w-[44px] flex items-center justify-center"
                        disabled={deleteMutation.isPending}
                        aria-label={t('gallery.ariaDeleteImage')}
                      >
                        <Trash2 className="w-5 h-5 text-white" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
                    <p className="text-sm font-medium text-accent">{image.category ? getCategoryName(image.category) : t('gallery.noCategory')}</p>
                    <p className="text-lg font-semibold">{getImageTitle(image)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
          </div>
        )}

        {view === "info" && (
          <div className="animate-fade-in">
            <InfoGallery />
          </div>
        )}
      </div>

      {/* Upload Dialog – lazy, nur wenn geöffnet */}
      {uploadDialogOpen && (
        <Suspense fallback={null}>
          <ImageUploadDialog
            open={uploadDialogOpen}
            onOpenChange={setUploadDialogOpen}
            onSuccess={() => queryClient.invalidateQueries({ queryKey: ['gallery-images', houseId] })}
            houseId={houseId}
          />
        </Suspense>
      )}

      {/* Image Edit Dialog – lazy, nur wenn ein Bild gewählt ist */}
      {imageToEdit && (
        <Suspense fallback={null}>
          <ImageEditDialog
            open={!!imageToEdit}
            onOpenChange={(open) => !open && setImageToEdit(null)}
            image={imageToEdit}
            onSuccess={() => queryClient.invalidateQueries({ queryKey: ['gallery-images', houseId] })}
          />
        </Suspense>
      )}

      {/* Lightbox Dialog */}
      <Dialog open={selectedImageIndex !== null} onOpenChange={closeLightbox}>
        <DialogContent className="max-w-[95vw] max-h-[95vh] p-0 bg-black/95 border-none">
          <div className="sr-only">
            <DialogTitle>{t('gallery.ariaLightboxTitle')}</DialogTitle>
            <DialogDescription>{t('gallery.ariaLightboxDesc')}</DialogDescription>
          </div>
          <button
            onClick={closeLightbox}
            className="absolute top-4 right-4 z-50 text-white hover:text-accent transition-colors"
          >
            <X className="h-8 w-8" />
          </button>

          {selectedImageIndex !== null && filteredImages[selectedImageIndex] && (
            <div className="relative w-full h-full flex items-center justify-center p-4">
              <Button
                variant="ghost"
                size="icon"
                className="absolute left-4 top-1/2 -translate-y-1/2 z-50 text-white hover:text-accent hover:bg-white/10"
                onClick={goToPrevious}
              >
                <ChevronLeft className="h-8 w-8" />
              </Button>

              <div className="flex flex-col items-center justify-center max-w-full max-h-full">
                <img
                  src={filteredImages[selectedImageIndex].url}
                  alt={filteredImages[selectedImageIndex].title}
                  className="max-w-full max-h-[80vh] object-contain rounded-lg"
                />
                <div className="text-white text-center mt-4">
                  <p className="text-sm text-accent">{filteredImages[selectedImageIndex].category ? getCategoryName(filteredImages[selectedImageIndex].category!) : t('gallery.noCategory')}</p>
                  <p className="text-xl font-semibold">{filteredImages[selectedImageIndex].title}</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    {selectedImageIndex + 1} / {filteredImages.length}
                  </p>
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon"
                className="absolute right-4 top-1/2 -translate-y-1/2 z-50 text-white hover:text-accent hover:bg-white/10"
                onClick={goToNext}
              >
                <ChevronRight className="h-8 w-8" />
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!imageToDelete} onOpenChange={() => setImageToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bild löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Möchten Sie das Bild "{imageToDelete?.title}" wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};

export default Gallery;
