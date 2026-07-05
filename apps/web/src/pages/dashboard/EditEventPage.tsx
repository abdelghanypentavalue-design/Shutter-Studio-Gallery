import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FileUploadZone } from '@/components/ui/FileUploadZone';
import { useAuthStore } from '@/stores';
import { toast } from '@/stores/toast';
import { api } from '@/lib/api';
import type { Event } from '@shutter-studio/shared';

export function EditEventPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuthStore();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [event, setEvent] = useState<Event | null>(null);

  const [form, setForm] = useState({
    client_name: '',
    event_name: '',
    description: '',
    start_date: '',
    end_date: '',
    publish_date: '',
    expire_date: '',
    theme_color: '#8B5CF6',
    status: 'draft',
    cover: null as File | null,
    presented_front: null as File | null,
    presented_back: null as File | null,
    client_logo: null as File | null,
  });

  useEffect(() => {
    if (!session?.token || !id) return;
    api.dashboard.getEvent(session.token, id).then((res) => {
      const ev = res.data as Event;
      setEvent(ev);
      const client = ev.client as { name?: string } | undefined;
      setForm({
        client_name: client?.name || '',
        event_name: ev.name,
        description: ev.description || '',
        start_date: ev.start_date?.slice(0, 16) || '',
        end_date: ev.end_date?.slice(0, 16) || '',
        publish_date: ev.publish_date?.slice(0, 16) || '',
        expire_date: ev.expire_date?.slice(0, 16) || '',
        theme_color: ev.theme_color || '#8B5CF6',
        status: ev.status,
        cover: null,
        presented_front: null,
        presented_back: null,
        client_logo: null,
      });
      setLoading(false);
    }).catch(() => {
      toast.error('Failed to load event');
      setLoading(false);
    });
  }, [session?.token, id]);

  const handleSave = async () => {
    if (!session?.token || !id) return;
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value instanceof File) fd.append(key, value);
        else if (value) fd.append(key, value as string);
      });
      await api.dashboard.updateEvent(session.token, id, fd);
      toast.success('Event updated', 'Changes saved successfully.');
      navigate('/dashboard/events');
    } catch (err) {
      toast.error('Update failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!session?.token || !id || !confirm('Delete this event permanently?')) return;
    try {
      await api.dashboard.deleteEvent(session.token, id);
      toast.success('Event deleted');
      navigate('/dashboard/events');
    } catch (err) {
      toast.error('Delete failed', (err as Error).message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-2 border-neon-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="text-center py-16">
        <p className="text-slate-400 mb-4">Event not found</p>
        <Link to="/dashboard/events"><Button variant="secondary">Back to Events</Button></Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <Link to="/dashboard/events" className="btn-ghost text-sm mb-2 inline-flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
          <h1 className="text-3xl font-bold text-white">Edit Event</h1>
          <p className="text-slate-400">{event.name}</p>
        </div>
        <Button variant="ghost" onClick={handleDelete} className="text-red-400 hover:text-red-300">
          <Trash2 className="w-4 h-4" /> Delete
        </Button>
      </div>

      <div className="glass-card space-y-5">
        <Input label="Client Name" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
        <Input label="Event Name" value={form.event_name} onChange={(e) => setForm({ ...form, event_name: e.target.value })} />
        <div>
          <label className="label">Description</label>
          <textarea className="input-field min-h-[100px] resize-none" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Start Date" type="datetime-local" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
          <Input label="End Date" type="datetime-local" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
          <Input label="Publish Date" type="datetime-local" value={form.publish_date} onChange={(e) => setForm({ ...form, publish_date: e.target.value })} />
          <Input label="Expire Date" type="datetime-local" value={form.expire_date} onChange={(e) => setForm({ ...form, expire_date: e.target.value })} />
        </div>
        <div>
          <label className="label">Status</label>
          <select className="input-field" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="draft">Draft</option>
            <option value="scheduled">Scheduled</option>
            <option value="published">Published</option>
            <option value="expired">Expired</option>
          </select>
        </div>
        <div>
          <label className="label">Theme Color</label>
          <input type="color" value={form.theme_color} onChange={(e) => setForm({ ...form, theme_color: e.target.value })} className="w-full h-12 rounded-xl cursor-pointer" />
        </div>
        {event.cover_url && (
          <div>
            <label className="label">Current Cover</label>
            <img src={event.cover_url} alt="Cover" className="h-32 rounded-xl object-cover" />
          </div>
        )}
        <FileUploadZone
          inputId="edit-presented-front"
          label="Presented For — front image"
          accept="image/*"
          files={form.presented_front}
          onFiles={(f) => setForm({ ...form, presented_front: f as File | null })}
        />
        {event.presented_front_url && (
          <img src={event.presented_front_url} alt="Current front" className="h-24 rounded-lg object-cover" />
        )}
        <FileUploadZone
          inputId="edit-presented-back"
          label="Presented For — back image"
          accept="image/*"
          files={form.presented_back}
          onFiles={(f) => setForm({ ...form, presented_back: f as File | null })}
        />
        {event.presented_back_url && (
          <img src={event.presented_back_url} alt="Current back" className="h-24 rounded-lg object-cover" />
        )}
        <FileUploadZone
          inputId="edit-cover"
          label="Replace cover image (optional)"
          accept="image/*"
          files={form.cover}
          onFiles={(f) => setForm({ ...form, cover: f as File | null })}
        />
        <FileUploadZone
          inputId="edit-logo"
          label="Replace client logo (optional)"
          accept="image/*"
          files={form.client_logo}
          onFiles={(f) => setForm({ ...form, client_logo: f as File | null })}
        />
      </div>

      <div className="flex justify-end gap-3">
        <Link to="/dashboard/events"><Button variant="secondary">Cancel</Button></Link>
        <Button onClick={handleSave} loading={saving}>
          <Save className="w-4 h-4" /> Save Changes
        </Button>
      </div>
    </div>
  );
}
