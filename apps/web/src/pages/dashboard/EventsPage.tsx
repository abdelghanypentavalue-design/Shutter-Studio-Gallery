import { useEffect, useState, lazy, Suspense } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Calendar, ExternalLink, Trash2, QrCode, Copy, Pencil, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EventCardSkeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores';
import { toast } from '@/stores/toast';
import { api } from '@/lib/api';
import { copyLinkWithFeedback } from '@/lib/clipboard';
import type { Event } from '@shutter-studio/shared';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

const QRCode3D = lazy(() =>
  import('@/components/gallery/three/QRCode3D').then((m) => ({ default: m.QRCode3D }))
);

const statusColors: Record<string, string> = {
  draft: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
  scheduled: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  published: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  expired: 'bg-red-500/20 text-red-400 border-red-500/30',
};

export function EventsPage() {
  const { session } = useAuthStore();
  const navigate = useNavigate();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [qrEvent, setQrEvent] = useState<Event | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [menuOpen]);

  useEffect(() => {
    if (!session?.token) return;
    api.dashboard.getEvents(session.token).then((res) => {
      setEvents(res.data as Event[]);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [session?.token]);

  const handleDelete = async (id: string) => {
    if (!session?.token || !confirm('Delete this event?')) return;
    try {
      await api.dashboard.deleteEvent(session.token, id);
      setEvents((prev) => prev.filter((e) => e.id !== id));
      toast.success('Event deleted');
    } catch (err) {
      toast.error('Delete failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Events</h1>
          <p className="text-slate-400">Manage your gallery events</p>
        </div>
        <Link to="/dashboard/events/new">
          <Button>
            <Plus className="w-4 h-4" />
            Create Event
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => <EventCardSkeleton key={i} />)}
        </div>
      ) : events.length === 0 ? (
        <motion.div
          className="glass-card text-center py-16"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <Calendar className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">No events yet</h3>
          <p className="text-slate-400 mb-6">Create your first gallery event</p>
          <Link to="/dashboard/events/new">
            <Button><Plus className="w-4 h-4" /> Create Event</Button>
          </Link>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event, i) => (
            <motion.div
              key={event.id}
              className="glass-card group overflow-hidden p-0"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <div className="relative h-48 bg-gradient-to-br from-neon-900/50 to-neon-800/30">
                {event.cover_url ? (
                  <img src={event.cover_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <Calendar className="w-12 h-12 text-neon-600/40" />
                  </div>
                )}
                <span className={cn('absolute top-3 right-3 px-2 py-1 rounded-lg text-xs font-medium border capitalize', statusColors[event.status])}>
                  {event.status}
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-semibold text-white mb-1 truncate">{event.name}</h3>
                <p className="text-sm text-slate-400 mb-3">
                  {(event.client as { name?: string })?.name || 'No client'}
                  {event.created_at && ` · ${format(new Date(event.created_at), 'MMM d, yyyy')}`}
                </p>
                <div className="flex items-center gap-1 flex-wrap">
                  {event.public_url && (
                    <>
                      <a href={event.public_url} target="_blank" rel="noopener" className="btn-ghost text-xs">
                        <ExternalLink className="w-3 h-3" /> View
                      </a>
                      <button
                        type="button"
                        onClick={() => copyLinkWithFeedback(event.public_url!)}
                        className="btn-ghost text-xs"
                        title="Copy gallery link"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </>
                  )}
                  {event.qr_code_png_url && (
                    <button
                      type="button"
                      onClick={() => setQrEvent(event)}
                      className="btn-ghost text-xs"
                      title="3D QR Code"
                    >
                      <QrCode className="w-3 h-3" />
                    </button>
                  )}
                  <div className="relative ml-auto">
                    <button
                      type="button"
                      className="btn-ghost text-xs"
                      onClick={(e) => { e.stopPropagation(); setMenuOpen(menuOpen === event.id ? null : event.id); }}
                      aria-label="Event options"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {menuOpen === event.id && (
                      <div className="absolute right-0 bottom-full mb-1 w-36 glass rounded-xl border border-white/10 py-1 z-20 shadow-lg" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
                          onClick={() => { setMenuOpen(null); navigate(`/dashboard/events/${event.id}/edit`); }}
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10"
                          onClick={() => { setMenuOpen(null); handleDelete(event.id); }}
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {qrEvent?.qr_code_png_url && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6"
          onClick={() => setQrEvent(null)}
          role="dialog"
          aria-modal="true"
          aria-label="3D QR Code"
        >
          <div
            className="glass-card max-w-sm w-full text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-white">{qrEvent.name}</h3>
            <p className="text-sm text-slate-400">Static QR — optimized for scanning</p>
            <Suspense fallback={<div className="w-64 h-64 mx-auto rounded-xl bg-white/5 animate-pulse" />}>
              <QRCode3D qrUrl={qrEvent.qr_code_png_url} themeColor={qrEvent.theme_color} size="lg" static />
            </Suspense>
            <div className="flex gap-2 justify-center">
              <a href={qrEvent.qr_code_png_url} download className="btn-secondary text-sm">Download PNG</a>
              <Button variant="ghost" onClick={() => setQrEvent(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
