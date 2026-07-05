import { v4 as uuidv4 } from 'uuid';
import { slugify } from '@shutter-studio/shared';
import type { Client, Event, Media, Activity, AppSettings } from '@shutter-studio/shared';

const now = () => new Date().toISOString();

export const DEFAULT_SETTINGS_ID = '00000000-0000-0000-0000-000000000001';

const defaultSettings: AppSettings = {
  id: DEFAULT_SETTINGS_ID,
  company_name: 'Shutter Studio',
  company_logo_url: null,
  brand_primary: '#8B5CF6',
  brand_secondary: '#A855F7',
  theme: 'dark',
  animation_enabled: true,
  animation_intensity: 'high',
  supabase_url: null,
  supabase_anon_key: null,
  storage_bucket: 'media',
  analytics_enabled: true,
  performance_lazy_load: true,
  performance_virtual_scroll: true,
  desktop_settings: {},
  mobile_settings: {},
  general_settings: {},
  updated_at: now(),
};

export const memoryStore = {
  clients: [] as Client[],
  events: [] as Event[],
  media: [] as Media[],
  activities: [] as Activity[],
  analytics: [] as Array<{
    id: string;
    event_id: string | null;
    type: string;
    visitor_id: string;
    country: string | null;
    device: string | null;
    os: string | null;
    browser: string | null;
    source: string | null;
    session_duration: number | null;
    metadata: Record<string, unknown>;
    created_at: string;
  }>,
  settings: { ...defaultSettings },
};

export function getDefaultSettings(): AppSettings {
  return { ...defaultSettings, updated_at: now() };
}

export function memCreateClient(name: string, logoUrl?: string): Client {
  const client: Client = {
    id: uuidv4(),
    name,
    logo_url: logoUrl || null,
    created_at: now(),
    updated_at: now(),
  };
  memoryStore.clients.unshift(client);
  return client;
}

export function memCreateEvent(input: Partial<Event> & { client_id: string; name: string }): Event {
  const client = memoryStore.clients.find((c) => c.id === input.client_id);
  const slug = slugify(input.name) + '-' + uuidv4().slice(0, 8);
  const event: Event = {
    id: uuidv4(),
    client_id: input.client_id,
    name: input.name,
    slug,
    description: input.description ?? null,
    start_date: input.start_date ?? null,
    end_date: input.end_date ?? null,
    publish_date: input.publish_date ?? null,
    expire_date: input.expire_date ?? null,
    theme_color: input.theme_color ?? '#8B5CF6',
    cover_url: input.cover_url ?? null,
    presented_front_url: input.presented_front_url ?? null,
    presented_back_url: input.presented_back_url ?? null,
    status: input.status ?? 'draft',
    public_url: input.public_url ?? null,
    qr_code_png_url: input.qr_code_png_url ?? null,
    qr_code_svg_url: input.qr_code_svg_url ?? null,
    created_at: now(),
    updated_at: now(),
    client,
  };
  memoryStore.events.unshift(event);
  return event;
}

export function memCreateMedia(input: Omit<Media, 'id' | 'created_at'>): Media {
  const item: Media = {
    ...input,
    id: uuidv4(),
    created_at: now(),
  };
  memoryStore.media.push(item);
  return item;
}

export function memLogActivity(type: string, description: string, eventId?: string): void {
  memoryStore.activities.unshift({
    id: uuidv4(),
    type: type as Activity['type'],
    event_id: eventId ?? null,
    description,
    metadata: {},
    created_at: now(),
  });
}

export function memAttachClient(event: Event): Event {
  const client = memoryStore.clients.find((c) => c.id === event.client_id);
  return { ...event, client };
}
