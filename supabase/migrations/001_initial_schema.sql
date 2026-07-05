-- Shutter Studio Gallery Database Schema
-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Clients table
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Events table
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  publish_date TIMESTAMPTZ,
  expire_date TIMESTAMPTZ,
  theme_color TEXT NOT NULL DEFAULT '#8B5CF6',
  cover_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published', 'expired')),
  public_url TEXT,
  qr_code_png_url TEXT,
  qr_code_svg_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(slug)
);

CREATE INDEX IF NOT EXISTS idx_events_client_id ON events(client_id);
CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
CREATE INDEX IF NOT EXISTS idx_events_slug ON events(slug);

-- Media table
CREATE TABLE IF NOT EXISTS media (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('photo', 'video')),
  url TEXT NOT NULL,
  thumbnail_url TEXT,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size BIGINT NOT NULL DEFAULT 0,
  width INTEGER,
  height INTEGER,
  duration REAL,
  is_highlight BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_media_event_id ON media(event_id);
CREATE INDEX IF NOT EXISTS idx_media_type ON media(type);
CREATE INDEX IF NOT EXISTS idx_media_highlight ON media(is_highlight);

-- Analytics events table
CREATE TABLE IF NOT EXISTS analytics_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('qr_scan', 'gallery_view', 'download', 'visitor')),
  visitor_id TEXT NOT NULL,
  country TEXT,
  device TEXT,
  os TEXT,
  browser TEXT,
  source TEXT,
  session_duration REAL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_event_id ON analytics_events(event_id);
CREATE INDEX IF NOT EXISTS idx_analytics_type ON analytics_events(type);
CREATE INDEX IF NOT EXISTS idx_analytics_visitor ON analytics_events(visitor_id);
CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at);

-- Activity log table
CREATE TABLE IF NOT EXISTS activities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type TEXT NOT NULL,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activities_created ON activities(created_at DESC);

-- App settings table (singleton)
CREATE TABLE IF NOT EXISTS app_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_name TEXT NOT NULL DEFAULT 'Shutter Studio',
  company_logo_url TEXT,
  brand_primary TEXT NOT NULL DEFAULT '#8B5CF6',
  brand_secondary TEXT NOT NULL DEFAULT '#A855F7',
  theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light', 'auto')),
  animation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  animation_intensity TEXT NOT NULL DEFAULT 'high' CHECK (animation_intensity IN ('low', 'medium', 'high')),
  supabase_url TEXT,
  supabase_anon_key TEXT,
  storage_bucket TEXT NOT NULL DEFAULT 'media',
  analytics_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  performance_lazy_load BOOLEAN NOT NULL DEFAULT TRUE,
  performance_virtual_scroll BOOLEAN NOT NULL DEFAULT TRUE,
  desktop_settings JSONB DEFAULT '{}',
  mobile_settings JSONB DEFAULT '{}',
  general_settings JSONB DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Insert default settings (singleton row)
INSERT INTO app_settings (id, company_name)
VALUES ('00000000-0000-0000-0000-000000000001', 'Shutter Studio')
ON CONFLICT (id) DO NOTHING;

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_clients_updated_at
  BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_events_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_app_settings_updated_at
  BEFORE UPDATE ON app_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Enable RLS
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE media ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- Public read policies for published events and media
CREATE POLICY "Public can view published events" ON events
  FOR SELECT USING (status = 'published' OR status = 'expired');

CREATE POLICY "Public can view media of published events" ON media
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM events WHERE events.id = media.event_id
      AND events.status IN ('published', 'expired')
    )
  );

CREATE POLICY "Public can view clients of published events" ON clients
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM events WHERE events.client_id = clients.id
      AND events.status IN ('published', 'expired')
    )
  );

-- Service role full access (backend uses service role key)
CREATE POLICY "Service role full access clients" ON clients FOR ALL USING (true);
CREATE POLICY "Service role full access events" ON events FOR ALL USING (true);
CREATE POLICY "Service role full access media" ON media FOR ALL USING (true);
CREATE POLICY "Service role full access analytics" ON analytics_events FOR ALL USING (true);
CREATE POLICY "Service role full access activities" ON activities FOR ALL USING (true);
CREATE POLICY "Service role full access settings" ON app_settings FOR ALL USING (true);

-- Public can insert analytics
CREATE POLICY "Public can insert analytics" ON analytics_events
  FOR INSERT WITH CHECK (true);

-- Storage bucket (run in Supabase dashboard or via API)
-- INSERT INTO storage.buckets (id, name, public) VALUES ('media', 'media', true);
