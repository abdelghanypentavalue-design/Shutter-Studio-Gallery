import { useEffect, useState, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Share2,
  Download,
  X,
  ChevronLeft,
  ChevronRight,
  Copy,
  Maximize2,
  Star,
  Image as ImageIcon,
  Video,
  Box,
  LayoutGrid,
} from 'lucide-react';
import { CinematicIntro } from '@/components/intro/CinematicIntro';
import { VirtualGalleryGrid } from '@/components/gallery/VirtualGalleryGrid';
import { GallerySkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { getVisitorId } from '@/lib/utils';
import { copyLinkWithFeedback } from '@/lib/clipboard';
import { useDebounce } from '@/hooks/useDebounce';
import { useGalleryColumns, usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import type { Event, Media } from '@shutter-studio/shared';

const PresentedFor3D = lazy(() =>
  import('@/components/gallery/three/PresentedFor3D').then((m) => ({ default: m.PresentedFor3D }))
);
const Gallery3DViewer = lazy(() =>
  import('@/components/gallery/three/Gallery3DViewer').then((m) => ({ default: m.Gallery3DViewer }))
);
const QRScanReveal3D = lazy(() =>
  import('@/components/gallery/three/QRScanReveal3D').then((m) => ({ default: m.QRScanReveal3D }))
);

type GalleryPhase = 'intro' | 'qr' | 'presented' | 'gallery';
type ViewMode = '3d' | 'grid';

function QRWelcomeScreen({
  event,
  onContinue,
}: {
  event: Event & { expired?: boolean };
  onContinue: () => void;
}) {
  const client = event.client as { name?: string } | undefined;

  useEffect(() => {
    const timer = window.setTimeout(onContinue, 7000);
    return () => window.clearTimeout(timer);
  }, [onContinue]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#030108]">
      <Suspense fallback={<div className="absolute inset-0 bg-[#030108]" />}>
        <QRScanReveal3D themeColor={event.theme_color} />
      </Suspense>

      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#030108]/80 pointer-events-none" />

      <motion.div
        className="relative z-20 min-h-screen flex flex-col items-center justify-end pb-12 px-6 text-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 0.8 }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.2, duration: 0.8, type: 'spring' }}
          className="mb-6 px-5 py-2 rounded-full border border-violet-400/40 bg-violet-500/10 text-violet-300 text-xs tracking-[0.35em] uppercase"
        >
          ✦ Scan Verified ✦
        </motion.div>

        <motion.h1
          className="text-3xl md:text-5xl font-bold text-white mb-2 drop-shadow-lg"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.6, duration: 0.7 }}
        >
          {event.name}
        </motion.h1>

        <motion.p
          className="text-slate-400 text-sm md:text-base mb-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2, duration: 0.6 }}
        >
          {client?.name}
        </motion.p>

        <motion.p
          className="text-violet-400/70 text-xs mb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2.3, duration: 0.6 }}
        >
          Opening your cinematic gallery experience…
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2.6, duration: 0.6 }}
        >
          <Button size="lg" onClick={onContinue} className="min-w-[140px] shadow-neon">
            Continue
          </Button>
        </motion.div>
      </motion.div>
    </div>
  );
}

export function PublicGalleryPage() {
  const { clientSlug, eventSlug } = useParams<{ clientSlug: string; eventSlug: string }>();
  const fromQr = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('src') === 'qr';
  }, []);

  const [phase, setPhase] = useState<GalleryPhase>(() => {
    if (typeof window === 'undefined') return 'intro';
    const path = window.location.pathname;
    const isFromQr = new URLSearchParams(window.location.search).get('src') === 'qr';
    const qrKey = `ssg_qr_seen_${path}`;
    const introKey = `ssg_gallery_intro_${path}`;
    if (isFromQr && sessionStorage.getItem(qrKey) !== '1') return 'qr';
    if (sessionStorage.getItem(introKey) === '1') return 'presented';
    return 'intro';
  });
  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [event, setEvent] = useState<(Event & { expired?: boolean }) | null>(null);
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [activeTab, setActiveTab] = useState<'highlights' | 'photos' | 'videos'>('photos');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const columns = useGalleryColumns();
  const reducedMotion = usePrefersReducedMotion();
  const loadingMoreRef = useRef(false);
  const [selectedMedia, setSelectedMedia] = useState<Media | null>(null);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [presentedPhotoUrl, setPresentedPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!reducedMotion || phase !== 'intro' || loading) return;
    sessionStorage.setItem(`ssg_gallery_intro_${window.location.pathname}`, '1');
    if (fromQr && event?.qr_code_png_url) setPhase('qr');
    else setPhase('presented');
  }, [reducedMotion, phase, loading, fromQr, event?.qr_code_png_url]);

  useEffect(() => {
    if (!clientSlug || !eventSlug) return;
    api.gallery.getEvent(clientSlug, eventSlug).then((res) => {
      setEvent(res.data as Event & { expired?: boolean });
      setLoading(false);
    }).catch(() => setLoading(false));

    api.gallery.track(clientSlug, eventSlug, {
      type: 'qr_scan',
      visitor_id: getVisitorId(),
      source: document.referrer || 'direct',
    });
    api.gallery.track(clientSlug, eventSlug, {
      type: 'gallery_view',
      visitor_id: getVisitorId(),
    });

    api.gallery.getMedia(clientSlug, eventSlug, 1, 'photo').then((res) => {
      const items = res.data as Media[];
      const first = items.find((m) => m.type === 'photo');
      if (first?.url) setPresentedPhotoUrl(first.url);
    }).catch(() => {});
  }, [clientSlug, eventSlug]);

  const loadMedia = useCallback(async (pageNum: number, type?: string) => {
    if (!clientSlug || !eventSlug) return;
    const res = await api.gallery.getMedia(
      clientSlug,
      eventSlug,
      pageNum,
      type === 'highlights' ? undefined : type === 'photos' ? 'photo' : type === 'videos' ? 'video' : undefined
    );
    const items = res.data as Media[];
    if (pageNum === 1) {
      setMedia(type === 'highlights' ? items.filter((m) => m.is_highlight) : items);
    } else {
      setMedia((prev) => [...prev, ...items]);
    }
    setHasMore(res.has_more);
  }, [clientSlug, eventSlug]);

  useEffect(() => {
    if (phase === 'gallery') {
      setPage(1);
      loadMedia(1, activeTab);
    }
  }, [phase, activeTab, loadMedia]);

  const loadMore = useCallback(() => {
    if (loadingMoreRef.current || !hasMore) return;
    loadingMoreRef.current = true;
    setPage((prev) => {
      const nextPage = prev + 1;
      loadMedia(nextPage, activeTab).finally(() => {
        loadingMoreRef.current = false;
      });
      return nextPage;
    });
  }, [hasMore, activeTab, loadMedia]);

  const filteredMedia = useMemo(() => {
    if (!debouncedSearch) return media;
    const q = debouncedSearch.toLowerCase();
    return media.filter((m) => m.filename.toLowerCase().includes(q));
  }, [media, debouncedSearch]);

  const openViewer = (item: Media) => {
    const index = filteredMedia.findIndex((m) => m.id === item.id);
    setViewerIndex(index);
    setSelectedMedia(item);
  };

  const navigateViewer = (dir: -1 | 1) => {
    const newIndex = viewerIndex + dir;
    if (newIndex >= 0 && newIndex < filteredMedia.length) {
      setViewerIndex(newIndex);
      setSelectedMedia(filteredMedia[newIndex]);
    }
  };

  const handleCopyLink = () => copyLinkWithFeedback();

  const shareGallery = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: event?.name, url: window.location.href });
      } catch {
        // user cancelled
      }
    } else {
      handleCopyLink();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen p-8">
        <GallerySkeleton />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="glass-card text-center">
          <h1 className="text-2xl font-bold text-white mb-2">Gallery Not Found</h1>
          <p className="text-slate-400">This gallery does not exist.</p>
        </div>
      </div>
    );
  }

  if (event.expired || event.status === 'expired') {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <motion.div className="glass-card max-w-md text-center py-16" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-6">
            <X className="w-8 h-8 text-red-400" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-3">Gallery Expired</h1>
          <p className="text-slate-400">This gallery is no longer available.</p>
        </motion.div>
      </div>
    );
  }

  if (phase === 'intro' && !reducedMotion) {
    return (
      <CinematicIntro
        onComplete={() => {
          sessionStorage.setItem(`ssg_gallery_intro_${window.location.pathname}`, '1');
          if (fromQr && event.qr_code_png_url) {
            setPhase('qr');
          } else {
            setPhase('presented');
          }
        }}
      />
    );
  }

  if (phase === 'qr' && event.qr_code_png_url) {
    return (
      <QRWelcomeScreen
        event={event}
        onContinue={() => {
          sessionStorage.setItem(`ssg_qr_seen_${window.location.pathname}`, '1');
          setPhase('presented');
        }}
      />
    );
  }

  if (phase === 'presented') {
    const client = event.client as { name?: string; logo_url?: string } | undefined;
    return (
      <div className="relative min-h-screen overflow-hidden">
        <Suspense fallback={<div className="absolute inset-0 bg-[#050208]" />}>
          <PresentedFor3D
            clientName={client?.name || event.name}
            frontUrl={event.presented_front_url || event.cover_url || presentedPhotoUrl || client?.logo_url}
            backUrl={event.presented_back_url}
            logoUrl={client?.logo_url}
            themeColor={event.theme_color}
          />
        </Suspense>

        <motion.div
          className="absolute top-[8%] left-0 right-0 z-20 text-center px-6 pointer-events-none"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
        >
          <p className="text-violet-300/80 text-xs md:text-sm mb-2 tracking-[0.35em] uppercase font-light">
            Presented For
          </p>
          <h1 className="text-3xl md:text-5xl font-bold text-white drop-shadow-lg">
            {client?.name || event.name}
          </h1>
        </motion.div>

        <div className="absolute bottom-0 left-0 right-0 h-36 bg-gradient-to-t from-[#050208]/70 via-[#050208]/20 to-transparent pointer-events-none z-10" />

        <motion.div
          className="absolute bottom-8 left-0 right-0 z-20 flex justify-center px-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.5 }}
        >
          <Button size="lg" className="min-w-[160px] shadow-neon" onClick={() => setPhase('gallery')}>
            Start
          </Button>
        </motion.div>
      </div>
    );
  }

  const show3D = viewMode === '3d' && activeTab !== 'videos' && filteredMedia.some((m) => m.type === 'photo');

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 glass border-b border-white/[0.06] px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-white">{event.name}</h1>
            <p className="text-sm text-slate-400">{(event.client as { name?: string })?.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleCopyLink} className="btn-ghost" aria-label="Copy link" title="Copy link">
              <Copy className="w-4 h-4" />
            </button>
            <button type="button" onClick={shareGallery} className="btn-ghost" aria-label="Share" title="Share">
              <Share2 className="w-4 h-4" />
            </button>
            <a href={`/api/gallery/${clientSlug}/${eventSlug}/download-all`} className="btn-secondary text-sm">
              <Download className="w-4 h-4" /> Download All
            </a>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-6 space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'highlights' as const, icon: Star, label: 'Highlights' },
              { id: 'photos' as const, icon: ImageIcon, label: 'Photos' },
              { id: 'videos' as const, icon: Video, label: 'Videos' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? 'bg-neon-600/20 text-neon-400 border border-neon-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm ${
                viewMode === '3d' ? 'bg-neon-600/20 text-neon-400 border border-neon-500/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Box className="w-4 h-4" /> 3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm ${
                viewMode === 'grid' ? 'bg-neon-600/20 text-neon-400 border border-neon-500/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-4 h-4" /> Grid
            </button>
          </div>
        </div>

        <div className="relative w-full sm:max-w-xs sm:ml-auto sm:-mt-14">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="search"
            placeholder="Search media..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-10 py-2 w-full"
          />
        </div>

        {filteredMedia.length === 0 ? (
          <div className="text-center py-16 text-slate-500">No media found</div>
        ) : show3D ? (
          <Suspense fallback={<GallerySkeleton />}>
            <Gallery3DViewer
              items={filteredMedia}
              onSelect={openViewer}
              themeColor={event.theme_color}
            />
          </Suspense>
        ) : (
          <VirtualGalleryGrid
            items={filteredMedia}
            onSelect={openViewer}
            onLoadMore={loadMore}
            hasMore={hasMore}
            columns={columns}
          />
        )}
      </div>

      <AnimatePresence>
        {selectedMedia && (
          <motion.div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button type="button" className="absolute top-4 right-4 p-2 text-white/60 hover:text-white z-10" onClick={() => setSelectedMedia(null)} aria-label="Close viewer">
              <X className="w-6 h-6" />
            </button>
            <button type="button" className="absolute left-4 p-2 text-white/60 hover:text-white z-10" onClick={() => navigateViewer(-1)} disabled={viewerIndex === 0} aria-label="Previous">
              <ChevronLeft className="w-8 h-8" />
            </button>
            <button type="button" className="absolute right-4 p-2 text-white/60 hover:text-white z-10" onClick={() => navigateViewer(1)} disabled={viewerIndex === filteredMedia.length - 1} aria-label="Next">
              <ChevronRight className="w-8 h-8" />
            </button>
            <motion.div className="max-w-[90vw] max-h-[85vh]" key={selectedMedia.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
              {selectedMedia.type === 'video' ? (
                <video src={selectedMedia.url} controls autoPlay className="max-w-full max-h-[85vh] rounded-xl" />
              ) : (
                <img src={selectedMedia.url} alt={selectedMedia.filename} className="max-w-full max-h-[85vh] object-contain rounded-xl" />
              )}
            </motion.div>
            <div className="absolute bottom-4 flex items-center gap-4">
              <a href={`/api/gallery/${clientSlug}/${eventSlug}/download/${selectedMedia.id}?visitor_id=${getVisitorId()}`} className="btn-secondary">
                <Download className="w-4 h-4" /> Download
              </a>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => copyLinkWithFeedback(selectedMedia.url)}
              >
                <Copy className="w-4 h-4" /> Copy
              </button>
              <span className="text-sm text-slate-400">{viewerIndex + 1} / {filteredMedia.length}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
