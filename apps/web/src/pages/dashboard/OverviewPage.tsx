import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';import {
  Users,
  Calendar,
  CheckCircle,
  FileEdit,
  Clock,
  QrCode,
  Eye,
  Download,
  UserCheck,
  HardDrive,
} from 'lucide-react';
import { StatCard } from '@/components/ui/StatCard';
import { StatCardSkeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores';
import { api } from '@/lib/api';
import { formatBytes } from '@shutter-studio/shared';
import type { DashboardStats, Activity } from '@shutter-studio/shared';
import { formatDistanceToNow } from 'date-fns';

export function OverviewPage() {
  const { session } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.token) return;

    let active = true;

    const fetchData = async () => {
      try {
        const [statsRes, activitiesRes] = await Promise.all([
          api.dashboard.getStats(session.token),
          api.dashboard.getActivities(session.token),
        ]);
        if (!active) return;
        setStats(statsRes.data as unknown as DashboardStats);
        setActivities(activitiesRes.data as Activity[]);
      } catch {
        if (!active) return;
        setStats({
          total_clients: 0,
          total_events: 0,
          published_events: 0,
          draft_events: 0,
          expired_events: 0,
          qr_scans: 0,
          gallery_views: 0,
          downloads: 0,
          visitors: 0,
          storage_usage_bytes: 0,
        });
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchData();
    return () => {
      active = false;
    };
  }, [session?.token]);
  const statCards = [
    { title: 'Total Clients', value: stats?.total_clients ?? 0, icon: Users },
    { title: 'Total Events', value: stats?.total_events ?? 0, icon: Calendar },
    { title: 'Published', value: stats?.published_events ?? 0, icon: CheckCircle },
    { title: 'Drafts', value: stats?.draft_events ?? 0, icon: FileEdit },
    { title: 'Expired', value: stats?.expired_events ?? 0, icon: Clock },
    { title: 'QR Scans', value: stats?.qr_scans ?? 0, icon: QrCode },
    { title: 'Gallery Views', value: stats?.gallery_views ?? 0, icon: Eye },
    { title: 'Downloads', value: stats?.downloads ?? 0, icon: Download },
    { title: 'Visitors', value: stats?.visitors ?? 0, icon: UserCheck },
    { title: 'Storage', value: formatBytes(stats?.storage_usage_bytes ?? 0), icon: HardDrive },
  ];

  return (
    <div className="space-y-8">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-3xl font-bold text-white mb-2">Overview</h1>
        <p className="text-slate-400">Welcome to your gallery dashboard</p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {loading
          ? Array.from({ length: 10 }).map((_, i) => <StatCardSkeleton key={i} />)
          : statCards.map((card, i) => (
              <StatCard key={card.title} {...card} delay={i * 0.05} />
            ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          className="glass-card"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
        >
          <h2 className="text-lg font-semibold text-white mb-4">Recent Activity</h2>
          {activities.length === 0 ? (
            <p className="text-slate-500 text-sm">No recent activity</p>
          ) : (
            <div className="space-y-3">
              {activities.map((activity) => (
                <div key={activity.id} className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.02]">
                  <div className="w-2 h-2 rounded-full bg-neon-500 mt-2 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-300">{activity.description}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>

        <motion.div
          className="glass-card"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4 }}
        >
          <h2 className="text-lg font-semibold text-white mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Create Event', href: '/dashboard/events/new', color: 'from-neon-600 to-neon-500' },
              { label: 'View Analytics', href: '/dashboard/analytics', color: 'from-blue-600 to-blue-500' },
              { label: 'Manage Events', href: '/dashboard/events', color: 'from-emerald-600 to-emerald-500' },
              { label: 'Settings', href: '/dashboard/settings', color: 'from-amber-600 to-amber-500' },
            ].map((action) => (
              <Link
                key={action.label}
                to={action.href}
                className={`p-4 rounded-xl bg-gradient-to-br ${action.color} text-white text-sm font-medium
                           hover:opacity-90 transition-opacity text-center`}
              >
                {action.label}
              </Link>
            ))}          </div>
        </motion.div>
      </div>
    </div>
  );
}
