import { getSupabase, STORAGE_BUCKET, USE_MEMORY_STORE } from '../config/index.js';
import type { Client, Event, Media, AppSettings, Activity } from '@shutter-studio/shared';
import { slugify } from '@shutter-studio/shared';
import { v4 as uuidv4 } from 'uuid';
import { saveLocalFile } from '../store/localFiles.js';
import {
  memoryStore,
  memCreateClient,
  memCreateEvent,
  memCreateMedia,
  memLogActivity,
  memAttachClient,
  getDefaultSettings,
  DEFAULT_SETTINGS_ID,
} from '../store/memoryStore.js';

export class ClientRepository {
  async findAll(): Promise<Client[]> {
    if (USE_MEMORY_STORE) return [...memoryStore.clients];
    const { data, error } = await getSupabase()!.from('clients').select('*').order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  }

  async findById(id: string): Promise<Client | null> {
    if (USE_MEMORY_STORE) return memoryStore.clients.find((c) => c.id === id) || null;
    const { data, error } = await getSupabase()!.from('clients').select('*').eq('id', id).single();
    if (error) return null;
    return data;
  }

  async create(name: string, logoUrl?: string): Promise<Client> {
    if (USE_MEMORY_STORE) return memCreateClient(name, logoUrl);
    const { data, error } = await getSupabase()!
      .from('clients')
      .insert({ name, logo_url: logoUrl || null })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  async update(id: string, updates: Partial<Client>): Promise<Client> {
    if (USE_MEMORY_STORE) {
      const idx = memoryStore.clients.findIndex((c) => c.id === id);
      if (idx === -1) throw new Error('Client not found');
      memoryStore.clients[idx] = { ...memoryStore.clients[idx], ...updates, updated_at: new Date().toISOString() };
      return memoryStore.clients[idx];
    }
    const { data, error } = await getSupabase()!.from('clients').update(updates).eq('id', id).select().single();
    if (error) throw new Error(error.message);
    return data;
  }
}

export class EventRepository {
  async findAll(page = 1, limit = 20): Promise<{ data: Event[]; total: number }> {
    if (USE_MEMORY_STORE) {
      const data = memoryStore.events.slice((page - 1) * limit, page * limit).map(memAttachClient);
      return { data, total: memoryStore.events.length };
    }
    const from = (page - 1) * limit;
    const { data, error, count } = await getSupabase()!
      .from('events')
      .select('*, client:clients(*)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, from + limit - 1);
    if (error) throw new Error(error.message);
    return { data: data || [], total: count || 0 };
  }

  async findById(id: string): Promise<Event | null> {
    if (USE_MEMORY_STORE) {
      const event = memoryStore.events.find((e) => e.id === id);
      return event ? memAttachClient(event) : null;
    }
    const { data, error } = await getSupabase()!
      .from('events')
      .select('*, client:clients(*)')
      .eq('id', id)
      .single();
    if (error) return null;
    return data;
  }

  async findBySlug(slug: string): Promise<Event | null> {
    if (USE_MEMORY_STORE) {
      const event = memoryStore.events.find((e) => e.slug === slug);
      return event ? memAttachClient(event) : null;
    }
    const { data, error } = await getSupabase()!
      .from('events')
      .select('*, client:clients(*)')
      .eq('slug', slug)
      .single();
    if (error) return null;
    return data;
  }

  async create(event: Partial<Event> & { client_id: string; name: string }): Promise<Event> {
    if (USE_MEMORY_STORE) return memCreateEvent(event);
    const slug = slugify(event.name) + '-' + uuidv4().slice(0, 8);
    const { data, error } = await getSupabase()!
      .from('events')
      .insert({ ...event, slug })
      .select('*, client:clients(*)')
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  async update(id: string, updates: Partial<Event>): Promise<Event> {
    if (USE_MEMORY_STORE) {
      const idx = memoryStore.events.findIndex((e) => e.id === id);
      if (idx === -1) throw new Error('Event not found');
      memoryStore.events[idx] = { ...memoryStore.events[idx], ...updates, updated_at: new Date().toISOString() };
      return memAttachClient(memoryStore.events[idx]);
    }
    const { data, error } = await getSupabase()!
      .from('events')
      .update(updates)
      .eq('id', id)
      .select('*, client:clients(*)')
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  async delete(id: string): Promise<void> {
    if (USE_MEMORY_STORE) {
      memoryStore.events = memoryStore.events.filter((e) => e.id !== id);
      memoryStore.media = memoryStore.media.filter((m) => m.event_id !== id);
      return;
    }
    const { error } = await getSupabase()!.from('events').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async getStats(): Promise<Record<string, number>> {
    if (USE_MEMORY_STORE) {
      return {
        total_events: memoryStore.events.length,
        published_events: memoryStore.events.filter((e) => e.status === 'published').length,
        draft_events: memoryStore.events.filter((e) => e.status === 'draft').length,
        expired_events: memoryStore.events.filter((e) => e.status === 'expired').length,
        total_clients: memoryStore.clients.length,
      };
    }
    const { count: total } = await getSupabase()!.from('events').select('*', { count: 'exact', head: true });
    const { count: published } = await getSupabase()!.from('events').select('*', { count: 'exact', head: true }).eq('status', 'published');
    const { count: draft } = await getSupabase()!.from('events').select('*', { count: 'exact', head: true }).eq('status', 'draft');
    const { count: expired } = await getSupabase()!.from('events').select('*', { count: 'exact', head: true }).eq('status', 'expired');
    const { count: clients } = await getSupabase()!.from('clients').select('*', { count: 'exact', head: true });
    return {
      total_events: total || 0,
      published_events: published || 0,
      draft_events: draft || 0,
      expired_events: expired || 0,
      total_clients: clients || 0,
    };
  }
}

export class MediaRepository {
  async findByEvent(eventId: string, type?: string, page = 1, limit = 50): Promise<{ data: Media[]; total: number }> {
    if (USE_MEMORY_STORE) {
      let items = memoryStore.media.filter((m) => m.event_id === eventId);
      if (type) items = items.filter((m) => m.type === type);
      const total = items.length;
      const data = items.slice((page - 1) * limit, page * limit);
      return { data, total };
    }
    const from = (page - 1) * limit;
    let query = getSupabase()!.from('media').select('*', { count: 'exact' }).eq('event_id', eventId);
    if (type) query = query.eq('type', type);
    const { data, error, count } = await query.order('sort_order').range(from, from + limit - 1);
    if (error) throw new Error(error.message);
    return { data: data || [], total: count || 0 };
  }

  async create(media: Omit<Media, 'id' | 'created_at'>): Promise<Media> {
    if (USE_MEMORY_STORE) return memCreateMedia(media);
    const { data, error } = await getSupabase()!.from('media').insert(media).select().single();
    if (error) throw new Error(error.message);
    return data;
  }

  async delete(id: string): Promise<void> {
    if (USE_MEMORY_STORE) {
      memoryStore.media = memoryStore.media.filter((m) => m.id !== id);
      return;
    }
    const { error } = await getSupabase()!.from('media').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async getStorageUsage(): Promise<number> {
    if (USE_MEMORY_STORE) return memoryStore.media.reduce((sum, m) => sum + (m.size || 0), 0);
    const { data, error } = await getSupabase()!.from('media').select('size');
    if (error) return 0;
    return (data || []).reduce((sum, m) => sum + (m.size || 0), 0);
  }
}

export class AnalyticsRepository {
  async track(event: {
    event_id?: string;
    type: string;
    visitor_id: string;
    country?: string;
    device?: string;
    os?: string;
    browser?: string;
    source?: string;
    session_duration?: number;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    if (USE_MEMORY_STORE) {
      memoryStore.analytics.push({ id: uuidv4(), ...event, created_at: new Date().toISOString() } as never);
      return;
    }
    const { error } = await getSupabase()!.from('analytics_events').insert(event);
    if (error) throw new Error(error.message);
  }

  async getGlobalStats(): Promise<Record<string, number>> {
    if (USE_MEMORY_STORE) {
      const events = memoryStore.analytics;
      const visitorIds = events.filter((e) => e.type === 'visitor').map((e) => e.visitor_id);
      return {
        qr_scans: events.filter((e) => e.type === 'qr_scan').length,
        gallery_views: events.filter((e) => e.type === 'gallery_view').length,
        downloads: events.filter((e) => e.type === 'download').length,
        visitors: new Set(visitorIds).size,
      };
    }
    const { count: qrScans } = await getSupabase()!.from('analytics_events').select('*', { count: 'exact', head: true }).eq('type', 'qr_scan');
    const { count: views } = await getSupabase()!.from('analytics_events').select('*', { count: 'exact', head: true }).eq('type', 'gallery_view');
    const { count: downloads } = await getSupabase()!.from('analytics_events').select('*', { count: 'exact', head: true }).eq('type', 'download');
    const { data: visitors } = await getSupabase()!.from('analytics_events').select('visitor_id').eq('type', 'visitor');
    const uniqueVisitors = new Set((visitors || []).map((v) => v.visitor_id)).size;
    return {
      qr_scans: qrScans || 0,
      gallery_views: views || 0,
      downloads: downloads || 0,
      visitors: uniqueVisitors,
    };
  }

  async getEventAnalytics(eventId: string): Promise<Record<string, unknown>> {
    if (USE_MEMORY_STORE) {
      const events = memoryStore.analytics.filter((e) => e.event_id === eventId);
      const countBy = (field: string) => {
        const map = new Map<string, number>();
        events.forEach((e) => {
          const val = String((e as Record<string, unknown>)[field] ?? 'Unknown');
          map.set(val, (map.get(val) || 0) + 1);
        });
        return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
      };
      const visitorIds = events.filter((e) => e.type === 'visitor').map((e) => e.visitor_id);
      return {
        qr_scans: events.filter((e) => e.type === 'qr_scan').length,
        gallery_views: events.filter((e) => e.type === 'gallery_view').length,
        downloads: events.filter((e) => e.type === 'download').length,
        visitors: new Set(visitorIds).size,
        returning_visitors: visitorIds.length - new Set(visitorIds).size,
        countries: countBy('country'),
        devices: countBy('device'),
        operating_systems: countBy('os'),
        browsers: countBy('browser'),
        traffic_sources: countBy('source'),
        avg_session_time: events.reduce((sum, e) => sum + (e.session_duration || 0), 0) / (events.length || 1),
      };
    }
    const { data } = await getSupabase()!.from('analytics_events').select('*').eq('event_id', eventId);
    const events = data || [];
    const countBy = (field: string) => {
      const map = new Map<string, number>();
      events.forEach((e) => {
        const val = (e as Record<string, string>)[field] || 'Unknown';
        map.set(val, (map.get(val) || 0) + 1);
      });
      return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
    };
    const visitorIds = events.filter((e) => e.type === 'visitor').map((e) => e.visitor_id);
    const returningVisitors = visitorIds.length - new Set(visitorIds).size;
    return {
      qr_scans: events.filter((e) => e.type === 'qr_scan').length,
      gallery_views: events.filter((e) => e.type === 'gallery_view').length,
      downloads: events.filter((e) => e.type === 'download').length,
      visitors: new Set(visitorIds).size,
      returning_visitors: returningVisitors,
      countries: countBy('country'),
      devices: countBy('device'),
      operating_systems: countBy('os'),
      browsers: countBy('browser'),
      traffic_sources: countBy('source'),
      avg_session_time: events.reduce((sum, e) => sum + (e.session_duration || 0), 0) / (events.length || 1),
    };
  }
}

export class ActivityRepository {
  async log(type: string, description: string, eventId?: string, metadata?: Record<string, unknown>): Promise<void> {
    if (USE_MEMORY_STORE) {
      memLogActivity(type, description, eventId);
      return;
    }
    await getSupabase()!.from('activities').insert({
      type,
      description,
      event_id: eventId || null,
      metadata: metadata || {},
    });
  }

  async getRecent(limit = 10): Promise<Activity[]> {
    if (USE_MEMORY_STORE) return memoryStore.activities.slice(0, limit);
    const { data, error } = await getSupabase()!
      .from('activities')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return data || [];
  }
}

export class SettingsRepository {
  async get(): Promise<AppSettings> {
    if (USE_MEMORY_STORE) return { ...memoryStore.settings };

    try {
      const supabase = getSupabase();
      if (!supabase) return getDefaultSettings();

      const { data, error } = await supabase.from('app_settings').select('*').limit(1).maybeSingle();
      if (error) {
        console.warn('[Settings] Read failed, using defaults:', error.message);
        return getDefaultSettings();
      }
      if (data) return data;

      const defaults = getDefaultSettings();
      const { data: created, error: insertError } = await supabase
        .from('app_settings')
        .insert({ ...defaults, id: DEFAULT_SETTINGS_ID })
        .select()
        .single();

      if (insertError) {
        console.warn('[Settings] Seed failed, using defaults:', insertError.message);
        return defaults;
      }
      return created;
    } catch (err) {
      console.warn('[Settings] Error, using defaults:', (err as Error).message);
      return getDefaultSettings();
    }
  }

  async update(updates: Partial<AppSettings>): Promise<AppSettings> {
    const { id: _id, updated_at: _updatedAt, ...safeUpdates } = updates;

    if (USE_MEMORY_STORE) {
      memoryStore.settings = {
        ...memoryStore.settings,
        ...safeUpdates,
        updated_at: new Date().toISOString(),
      };
      return { ...memoryStore.settings };
    }

    try {
      const current = await this.get();
      const supabase = getSupabase();
      if (!supabase) {
        memoryStore.settings = { ...current, ...safeUpdates, updated_at: new Date().toISOString() };
        return { ...memoryStore.settings };
      }

      const payload = {
        ...current,
        ...safeUpdates,
        id: current.id || DEFAULT_SETTINGS_ID,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('app_settings')
        .upsert(payload, { onConflict: 'id' })
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    } catch (err) {
      console.warn('[Settings] Update failed, saving locally:', (err as Error).message);
      memoryStore.settings = {
        ...memoryStore.settings,
        ...safeUpdates,
        updated_at: new Date().toISOString(),
      };
      return { ...memoryStore.settings };
    }
  }
}

export class StorageService {
  async upload(file: Express.Multer.File, filePath: string): Promise<string> {
    if (USE_MEMORY_STORE) {
      return saveLocalFile(file.buffer, filePath, file.mimetype);
    }
    const { data, error } = await getSupabase()!.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, file.buffer, { contentType: file.mimetype, upsert: true });
    if (error) throw new Error(error.message);
    const { data: urlData } = getSupabase()!.storage.from(STORAGE_BUCKET).getPublicUrl(data.path);
    return urlData.publicUrl;
  }

  async uploadBuffer(buffer: Buffer, filePath: string, contentType: string): Promise<string> {
    if (USE_MEMORY_STORE) {
      return saveLocalFile(buffer, filePath, contentType);
    }
    const { data, error } = await getSupabase()!.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, buffer, { contentType, upsert: true });
    if (error) throw new Error(error.message);
    const { data: urlData } = getSupabase()!.storage.from(STORAGE_BUCKET).getPublicUrl(data.path);
    return urlData.publicUrl;
  }
}
