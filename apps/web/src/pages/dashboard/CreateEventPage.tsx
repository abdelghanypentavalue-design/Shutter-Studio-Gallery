import { useState, useCallback, useMemo, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  Calendar,
  Image,
  Camera,
  Video,
  CheckCircle,
  Rocket,
  ChevronRight,
  ChevronLeft,
  Copy,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FileUploadZone } from '@/components/ui/FileUploadZone';
import { useAuthStore } from '@/stores';
import { toast } from '@/stores/toast';
import { api } from '@/lib/api';
import { copyLinkWithFeedback } from '@/lib/clipboard';
import { cn } from '@/lib/utils';

const QRCode3D = lazy(() =>
  import('@/components/gallery/three/QRCode3D').then((m) => ({ default: m.QRCode3D }))
);

const steps = [
  { id: 1, title: 'Client', icon: User, description: 'Client information' },
  { id: 2, title: 'Event', icon: Calendar, description: 'Event details' },
  { id: 3, title: 'Display', icon: Image, description: 'Front & back photos' },
  { id: 4, title: 'Photos', icon: Camera, description: 'Upload photos' },
  { id: 5, title: 'Videos', icon: Video, description: 'Upload videos' },
  { id: 6, title: 'Review', icon: CheckCircle, description: 'Review & confirm' },
  { id: 7, title: 'Publish', icon: Rocket, description: 'Publish gallery' },
];

export function CreateEventPage() {
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [createdEventId, setCreatedEventId] = useState<string | null>(null);
  const [publishResult, setPublishResult] = useState<{ public_url?: string; qr_code_png_url?: string } | null>(null);
  const { session } = useAuthStore();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    client_name: '',
    client_logo: null as File | null,
    event_name: '',
    description: '',
    start_date: '',
    end_date: '',
    publish_date: '',
    expire_date: '',
    theme_color: '#8B5CF6',
    cover: null as File | null,
    presented_front: null as File | null,
    presented_back: null as File | null,
    photos: [] as File[],
    videos: [] as File[],
  });

  const coverPreview = useMemo(
    () => (form.cover ? URL.createObjectURL(form.cover) : null),
    [form.cover]
  );

  const updateForm = useCallback((updates: Partial<typeof form>) => {
    setForm((prev) => ({ ...prev, ...updates }));
  }, []);

  const handleCreate = async () => {
    if (!session?.token) {
      toast.error('Not authenticated', 'Please sign in again.');
      navigate('/login');
      return;
    }

    setLoading(true);
    toast.info('Creating event...', 'Uploading media, please wait.');

    try {
      const fd = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value instanceof File) fd.append(key, value);
        else if (Array.isArray(value)) value.forEach((f) => fd.append(key, f));
        else if (value) fd.append(key, value as string);
      });

      const res = await api.dashboard.createEvent(session.token, fd);
      const event = res.data as { id: string; name: string };
      setCreatedEventId(event.id);
      setCurrentStep(7);
      toast.success('Event created!', `"${event.name}" is ready to publish.`);
    } catch (err) {
      toast.error('Failed to create event', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!session?.token || !createdEventId) return;
    setLoading(true);
    toast.info('Publishing gallery...', 'Generating QR code and public URL.');

    try {
      const res = await api.dashboard.publishEvent(session.token, createdEventId);
      const data = res.data as { public_url?: string; qr_code_png_url?: string; name?: string };
      setPublishResult(data);
      toast.success('Gallery published!', data.public_url || 'Your gallery is now live.');
    } catch (err) {
      toast.error('Publish failed', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-5">
            <Input
              label="Client Name"
              value={form.client_name}
              onChange={(e) => updateForm({ client_name: e.target.value })}
              placeholder="BMW, Apple, etc."
              required
            />
            <FileUploadZone
              inputId="client-logo"
              label={form.client_logo ? form.client_logo.name : 'Drop client logo or click to upload'}
              accept="image/*"
              files={form.client_logo}
              onFiles={(f) => updateForm({ client_logo: f as File | null })}
            />
          </div>
        );
      case 2:
        return (
          <div className="space-y-5">
            <Input label="Event Name" value={form.event_name} onChange={(e) => updateForm({ event_name: e.target.value })} required />
            <div>
              <label className="label">Description</label>
              <textarea className="input-field min-h-[100px] resize-none" value={form.description} onChange={(e) => updateForm({ description: e.target.value })} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Start Date" type="datetime-local" value={form.start_date} onChange={(e) => updateForm({ start_date: e.target.value })} />
              <Input label="End Date" type="datetime-local" value={form.end_date} onChange={(e) => updateForm({ end_date: e.target.value })} />
              <Input label="Publish Date" type="datetime-local" value={form.publish_date} onChange={(e) => updateForm({ publish_date: e.target.value })} />
              <Input label="Expire Date" type="datetime-local" value={form.expire_date} onChange={(e) => updateForm({ expire_date: e.target.value })} />
            </div>
            <div>
              <label className="label">Theme Color</label>
              <input type="color" value={form.theme_color} onChange={(e) => updateForm({ theme_color: e.target.value })} className="w-full h-12 rounded-xl cursor-pointer" />
            </div>
          </div>
        );
      case 3:
        return (
          <div className="space-y-6">
            <p className="text-sm text-slate-400">
              Upload two images for the &quot;Presented For&quot; 3D card — front and back. Clients will see them flip in 3D.
            </p>
            <FileUploadZone
              inputId="presented_front"
              label="Front image (required for best result)"
              accept="image/*"
              files={form.presented_front}
              onFiles={(f) => updateForm({ presented_front: f as File | null })}
              preview={
                form.presented_front ? (
                  <img src={URL.createObjectURL(form.presented_front)} alt="Front" className="max-h-48 mx-auto rounded-xl object-cover" />
                ) : (
                  <>
                    <Image className="w-10 h-10 text-slate-500 mx-auto mb-2" />
                    <p className="text-slate-400">Front of presented card</p>
                  </>
                )
              }
            />
            <FileUploadZone
              inputId="presented_back"
              label="Back image"
              accept="image/*"
              files={form.presented_back}
              onFiles={(f) => updateForm({ presented_back: f as File | null })}
              preview={
                form.presented_back ? (
                  <img src={URL.createObjectURL(form.presented_back)} alt="Back" className="max-h-48 mx-auto rounded-xl object-cover" />
                ) : (
                  <>
                    <Image className="w-10 h-10 text-slate-500 mx-auto mb-2" />
                    <p className="text-slate-400">Back of presented card</p>
                  </>
                )
              }
            />
            <FileUploadZone
              inputId="cover"
              label="Gallery cover (optional)"
              accept="image/*"
              files={form.cover}
              onFiles={(f) => updateForm({ cover: f as File | null })}
              preview={
                form.cover && coverPreview ? (
                  <img src={coverPreview} alt="Cover preview" className="max-h-40 mx-auto rounded-xl" />
                ) : (
                  <p className="text-slate-500 text-sm">Optional cover for event listing</p>
                )
              }
            />
          </div>
        );
      case 4:
        return (
          <div>
            <FileUploadZone
              inputId="photos"
              label="Drop photos here (unlimited)"
              accept="image/*"
              multiple
              files={form.photos}
              onFiles={(f) => updateForm({ photos: (f as File[]) || [] })}
              className="mb-4"
              preview={
                <>
                  <Camera className="w-10 h-10 text-slate-500 mx-auto mb-2" />
                  <p className="text-slate-400">Drop photos here (unlimited)</p>
                </>
              }
            />
            {form.photos.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {form.photos.slice(0, 8).map((f, i) => (
                  <div key={`${f.name}-${i}`} className="aspect-square rounded-lg overflow-hidden bg-white/5">
                    <img src={URL.createObjectURL(f)} alt="" className="w-full h-full object-cover" loading="lazy" />
                  </div>
                ))}
                {form.photos.length > 8 && (
                  <div className="aspect-square rounded-lg bg-white/5 flex items-center justify-center text-slate-400 text-sm">
                    +{form.photos.length - 8}
                  </div>
                )}
              </div>
            )}
            <p className="text-sm text-emerald-400/80 mt-2">{form.photos.length} photos selected</p>
          </div>
        );
      case 5:
        return (
          <div>
            <FileUploadZone
              inputId="videos"
              label="Drop videos here (unlimited)"
              accept="video/*"
              multiple
              files={form.videos}
              onFiles={(f) => updateForm({ videos: (f as File[]) || [] })}
              preview={
                <>
                  <Video className="w-10 h-10 text-slate-500 mx-auto mb-2" />
                  <p className="text-slate-400">Drop videos here (unlimited)</p>
                </>
              }
            />
            <p className="text-sm text-emerald-400/80 mt-2">{form.videos.length} videos selected</p>
          </div>
        );
      case 6:
        return (
          <div className="space-y-4">
            <div className="glass rounded-xl p-4 space-y-2">
              <div className="flex justify-between"><span className="text-slate-400">Client</span><span className="text-white">{form.client_name}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Event</span><span className="text-white">{form.event_name}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Photos</span><span className="text-white">{form.photos.length}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Videos</span><span className="text-white">{form.videos.length}</span></div>
              <div className="flex justify-between items-center"><span className="text-slate-400">Theme</span><div className="w-6 h-6 rounded" style={{ backgroundColor: form.theme_color }} /></div>
            </div>
            <p className="text-sm text-slate-400">Click Create Event to upload everything and proceed to publish.</p>
          </div>
        );
      case 7:
        return (
          <div className="text-center space-y-6">
            {publishResult ? (
              <>
                <CheckCircle className="w-16 h-16 text-emerald-400 mx-auto" />
                <h3 className="text-xl font-semibold text-white">Gallery Published!</h3>
                {publishResult.public_url && (
                  <div className="glass rounded-xl p-4 space-y-3">
                    <p className="text-sm text-slate-400">Public URL</p>
                    <a href={publishResult.public_url} className="text-neon-400 hover:underline break-all block">{publishResult.public_url}</a>
                    <Button variant="secondary" onClick={() => copyLinkWithFeedback(publishResult.public_url!)}>
                      <Copy className="w-4 h-4" /> Copy Link
                    </Button>
                  </div>
                )}
                {publishResult.qr_code_png_url && (
                  <Suspense fallback={<div className="w-48 h-48 mx-auto rounded-xl bg-white/5 animate-pulse" />}>
                    <QRCode3D
                      qrUrl={publishResult.qr_code_png_url}
                      themeColor={form.theme_color}
                      size="md"
                      className="mx-auto"
                      static
                    />
                  </Suspense>
                )}
                <Button onClick={() => navigate('/dashboard/events')}>View Events</Button>
              </>
            ) : createdEventId ? (
              <>
                <Rocket className="w-16 h-16 text-neon-400 mx-auto" />
                <h3 className="text-xl font-semibold text-white">Ready to Publish</h3>
                <p className="text-slate-400">This will create your gallery, QR code, and public URL.</p>
                <Button onClick={handlePublish} loading={loading}>Publish Gallery</Button>
              </>
            ) : (
              <p className="text-slate-400">Creating event...</p>
            )}
          </div>
        );
      default:
        return null;
    }
  };

  const canProceed = () => {
    if (currentStep === 1) return form.client_name.trim().length > 0;
    if (currentStep === 2) return form.event_name.trim().length > 0;
    return true;
  };

  const handleNext = () => {
    if (currentStep === 6) {
      handleCreate();
    } else if (currentStep < 7) {
      setCurrentStep((s) => s + 1);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Create Event</h1>
        <p className="text-slate-400">Step {currentStep} of {steps.length}</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2">
        {steps.map((step) => (
          <button
            key={step.id}
            type="button"
            onClick={() => step.id <= currentStep && setCurrentStep(step.id)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-xl text-sm whitespace-nowrap transition-all',
              currentStep === step.id ? 'bg-neon-600/20 text-neon-400 border border-neon-500/30' :
              step.id < currentStep ? 'text-slate-300 bg-white/5' : 'text-slate-600'
            )}
          >
            <step.icon className="w-4 h-4" />
            {step.title}
          </button>
        ))}
      </div>

      <motion.div className="glass-card min-h-[400px]" key={currentStep}>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
          >
            <h2 className="text-lg font-semibold text-white mb-6">{steps[currentStep - 1].description}</h2>
            {renderStep()}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {currentStep < 7 && (
        <div className="flex justify-between">
          <Button variant="secondary" onClick={() => setCurrentStep((s) => Math.max(1, s - 1))} disabled={currentStep === 1}>
            <ChevronLeft className="w-4 h-4" /> Back
          </Button>
          <Button onClick={handleNext} disabled={!canProceed() || loading} loading={loading && currentStep === 6}>
            {currentStep === 6 ? 'Create Event' : 'Next'} <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
