import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Save, Building2, Palette, Zap, Database, BarChart2, Gauge, Monitor, Smartphone, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthStore } from '@/stores';
import { toast } from '@/stores/toast';
import { api } from '@/lib/api';
import type { AppSettings } from '@shutter-studio/shared';
import { cn } from '@/lib/utils';

const defaultSettings: Partial<AppSettings> = {
  company_name: 'Shutter Studio',
  brand_primary: '#8B5CF6',
  brand_secondary: '#A855F7',
  theme: 'dark',
  animation_enabled: true,
  animation_intensity: 'high',
  storage_bucket: 'media',
  analytics_enabled: true,
  performance_lazy_load: true,
  performance_virtual_scroll: true,
  desktop_settings: {},
  mobile_settings: {},
  general_settings: {},
};

const sections = [
  { id: 'general', label: 'General', icon: Building2 },
  { id: 'brand', label: 'Brand', icon: Palette },
  { id: 'animation', label: 'Animation', icon: Zap },
  { id: 'supabase', label: 'Supabase', icon: Database },
  { id: 'analytics', label: 'Analytics', icon: BarChart2 },
  { id: 'performance', label: 'Performance', icon: Gauge },
  { id: 'desktop', label: 'Desktop', icon: Monitor },
  { id: 'mobile', label: 'Mobile', icon: Smartphone },
];

export function SettingsPage() {
  const { session } = useAuthStore();
  const [activeSection, setActiveSection] = useState('general');
  const [settings, setSettings] = useState<Partial<AppSettings>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!session?.token) return;
    api.dashboard.getSettings(session.token).then((res) => {
      setSettings({ ...defaultSettings, ...((res.data as AppSettings | null) || {}) });
      setLoading(false);
    }).catch((err) => {
      setSettings({ ...defaultSettings });
      toast.error('Could not load settings', (err as Error).message);
      setLoading(false);
    });
  }, [session?.token]);

  const handleSave = async () => {
    if (!session?.token) return;
    setSaving(true);
    try {
      await api.dashboard.updateSettings(session.token, settings);
      setSaved(true);
      toast.success('Settings saved');
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      toast.error('Save failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const update = (key: string, value: unknown) => setSettings((prev) => ({ ...prev, [key]: value }));

  if (loading) {
    return <div className="animate-pulse space-y-4">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-16 bg-white/5 rounded-xl" />)}</div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Settings</h1>
          <p className="text-slate-400">Configure your platform</p>
        </div>
        <Button onClick={handleSave} loading={saving}>
          <Save className="w-4 h-4" />
          {saved ? 'Saved!' : 'Save Changes'}
        </Button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <nav className="lg:w-56 flex lg:flex-col gap-1 overflow-x-auto">
          {sections.map((section) => (
            <button
              key={section.id}
              onClick={() => setActiveSection(section.id)}
              className={cn(
                'flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium whitespace-nowrap transition-all',
                activeSection === section.id ? 'bg-neon-600/15 text-neon-400 border border-neon-500/20' : 'text-slate-400 hover:text-white hover:bg-white/5'
              )}
            >
              <section.icon className="w-4 h-4" />
              {section.label}
            </button>
          ))}
        </nav>

        <motion.div className="flex-1 glass-card" key={activeSection} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }}>
          {activeSection === 'general' && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2"><Settings2 className="w-5 h-5" /> General Settings</h2>
              <Input label="Company Name" value={settings.company_name || ''} onChange={(e) => update('company_name', e.target.value)} />
              <div>
                <label className="label">Theme</label>
                <select className="input-field" value={settings.theme || 'dark'} onChange={(e) => update('theme', e.target.value)}>
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                  <option value="auto">Auto</option>
                </select>
              </div>
            </div>
          )}

          {activeSection === 'brand' && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2"><Palette className="w-5 h-5" /> Brand Colors</h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Primary Color</label>
                  <input type="color" value={settings.brand_primary || '#8B5CF6'} onChange={(e) => update('brand_primary', e.target.value)} className="w-full h-12 rounded-xl cursor-pointer" />
                </div>
                <div>
                  <label className="label">Secondary Color</label>
                  <input type="color" value={settings.brand_secondary || '#A855F7'} onChange={(e) => update('brand_secondary', e.target.value)} className="w-full h-12 rounded-xl cursor-pointer" />
                </div>
              </div>
            </div>
          )}

          {activeSection === 'animation' && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2"><Zap className="w-5 h-5" /> Animation Settings</h2>
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={settings.animation_enabled ?? true} onChange={(e) => update('animation_enabled', e.target.checked)} className="w-5 h-5 rounded accent-neon-500" />
                <span className="text-slate-300">Enable animations</span>
              </label>
              <div>
                <label className="label">Intensity</label>
                <select className="input-field" value={settings.animation_intensity || 'high'} onChange={(e) => update('animation_intensity', e.target.value)}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>
          )}

          {activeSection === 'supabase' && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2"><Database className="w-5 h-5" /> Supabase Settings</h2>
              <Input label="Supabase URL" value={settings.supabase_url || ''} onChange={(e) => update('supabase_url', e.target.value)} placeholder="https://your-project.supabase.co" />
              <Input label="Anon Key" value={settings.supabase_anon_key || ''} onChange={(e) => update('supabase_anon_key', e.target.value)} type="password" />
              <Input label="Storage Bucket" value={settings.storage_bucket || 'media'} onChange={(e) => update('storage_bucket', e.target.value)} />
            </div>
          )}

          {activeSection === 'analytics' && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2"><BarChart2 className="w-5 h-5" /> Analytics Settings</h2>
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={settings.analytics_enabled ?? true} onChange={(e) => update('analytics_enabled', e.target.checked)} className="w-5 h-5 rounded accent-neon-500" />
                <span className="text-slate-300">Enable analytics tracking</span>
              </label>
            </div>
          )}

          {activeSection === 'performance' && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2"><Gauge className="w-5 h-5" /> Performance Settings</h2>
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={settings.performance_lazy_load ?? true} onChange={(e) => update('performance_lazy_load', e.target.checked)} className="w-5 h-5 rounded accent-neon-500" />
                <span className="text-slate-300">Lazy load images and videos</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={settings.performance_virtual_scroll ?? true} onChange={(e) => update('performance_virtual_scroll', e.target.checked)} className="w-5 h-5 rounded accent-neon-500" />
                <span className="text-slate-300">Virtual scrolling for large galleries</span>
              </label>
            </div>
          )}

          {(activeSection === 'desktop' || activeSection === 'mobile') && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-white capitalize">{activeSection} Settings</h2>
              <p className="text-slate-400">Configure {activeSection}-specific preferences for Tauri/Capacitor builds.</p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
