export type EventStatus = 'draft' | 'scheduled' | 'published' | 'expired';

export type MediaType = 'photo' | 'video';

export type ActivityType =
  | 'event_created'
  | 'event_published'
  | 'event_updated'
  | 'event_expired'
  | 'media_uploaded'
  | 'qr_scanned'
  | 'gallery_viewed'
  | 'download';

export interface Client {
  id: string;
  name: string;
  logo_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Event {
  id: string;
  client_id: string;
  name: string;
  slug: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  publish_date: string | null;
  expire_date: string | null;
  theme_color: string;
  cover_url: string | null;
  presented_front_url?: string | null;
  presented_back_url?: string | null;
  status: EventStatus;
  public_url: string | null;
  qr_code_png_url: string | null;
  qr_code_svg_url: string | null;
  created_at: string;
  updated_at: string;
  client?: Client;
  media_count?: { photos: number; videos: number };
}

export interface Media {
  id: string;
  event_id: string;
  type: MediaType;
  url: string;
  thumbnail_url: string | null;
  filename: string;
  mime_type: string;
  size: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  is_highlight: boolean;
  sort_order: number;
  created_at: string;
}

export interface AnalyticsEvent {
  id: string;
  event_id: string | null;
  type: 'qr_scan' | 'gallery_view' | 'download' | 'visitor';
  visitor_id: string;
  country: string | null;
  device: string | null;
  os: string | null;
  browser: string | null;
  source: string | null;
  session_duration: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Activity {
  id: string;
  type: ActivityType;
  event_id: string | null;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AppSettings {
  id: string;
  company_name: string;
  company_logo_url: string | null;
  brand_primary: string;
  brand_secondary: string;
  theme: 'dark' | 'light' | 'auto';
  animation_enabled: boolean;
  animation_intensity: 'low' | 'medium' | 'high';
  supabase_url: string | null;
  supabase_anon_key: string | null;
  storage_bucket: string;
  analytics_enabled: boolean;
  performance_lazy_load: boolean;
  performance_virtual_scroll: boolean;
  desktop_settings: Record<string, unknown>;
  mobile_settings: Record<string, unknown>;
  general_settings: Record<string, unknown>;
  updated_at: string;
}

export interface DashboardStats {
  total_clients: number;
  total_events: number;
  published_events: number;
  draft_events: number;
  expired_events: number;
  qr_scans: number;
  gallery_views: number;
  downloads: number;
  visitors: number;
  storage_usage_bytes: number;
}

export interface EventAnalytics {
  event_id: string;
  qr_scans: number;
  gallery_views: number;
  downloads: number;
  visitors: number;
  returning_visitors: number;
  countries: { name: string; count: number }[];
  devices: { name: string; count: number }[];
  operating_systems: { name: string; count: number }[];
  browsers: { name: string; count: number }[];
  traffic_sources: { name: string; count: number }[];
  avg_session_time: number;
  daily_views: { date: string; views: number }[];
}

export interface CreateEventPayload {
  client_name: string;
  client_logo?: File | string;
  event_name: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  publish_date?: string;
  expire_date?: string;
  theme_color?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthSession {
  token: string;
  email: string;
  expires_at: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

export const STATIC_AUTH = {
  email: 'abdelghany@admin.com',
  password: 'shutterstudio',
} as const;

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function getEventStatus(event: Pick<Event, 'status' | 'publish_date' | 'expire_date'>): EventStatus {
  const now = new Date();
  if (event.expire_date && new Date(event.expire_date) < now) return 'expired';
  if (event.publish_date && new Date(event.publish_date) > now) return 'scheduled';
  if (event.status === 'published') return 'published';
  return event.status;
}
