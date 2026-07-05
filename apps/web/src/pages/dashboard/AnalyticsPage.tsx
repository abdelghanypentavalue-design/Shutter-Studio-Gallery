import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { QrCode, Eye, Download, UserCheck } from 'lucide-react';
import { StatCard } from '@/components/ui/StatCard';
import { StatCardSkeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores';
import { api } from '@/lib/api';

const COLORS = ['#8B5CF6', '#A855F7', '#C084FC', '#DDD6FE', '#6B21A8'];

export function AnalyticsPage() {
  const { session } = useAuthStore();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.token) return;
    api.dashboard.getAnalytics(session.token).then((res) => {
      setStats(res.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [session?.token]);

  const chartData = stats
    ? [
        { name: 'QR Scans', value: stats.qr_scans || 0 },
        { name: 'Views', value: stats.gallery_views || 0 },
        { name: 'Downloads', value: stats.downloads || 0 },
        { name: 'Visitors', value: stats.visitors || 0 },
      ]
    : [];

  return (
    <div className="space-y-8">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-3xl font-bold text-white mb-2">Analytics</h1>
        <p className="text-slate-400">Global performance insights</p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <StatCard title="QR Scans" value={stats?.qr_scans ?? 0} icon={QrCode} delay={0} />
            <StatCard title="Gallery Views" value={stats?.gallery_views ?? 0} icon={Eye} delay={0.1} />
            <StatCard title="Downloads" value={stats?.downloads ?? 0} icon={Download} delay={0.2} />
            <StatCard title="Visitors" value={stats?.visitors ?? 0} icon={UserCheck} delay={0.3} />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div className="glass-card" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
          <h2 className="text-lg font-semibold text-white mb-6">Engagement Overview</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} />
              <Tooltip
                contentStyle={{ background: 'rgba(25,15,45,0.95)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: '12px' }}
                labelStyle={{ color: '#f8fafc' }}
              />
              <Bar dataKey="value" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>

        <motion.div className="glass-card" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
          <h2 className="text-lg font-semibold text-white mb-6">Distribution</h2>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={chartData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} dataKey="value" label>
                {chartData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: 'rgba(25,15,45,0.95)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: '12px' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </motion.div>
      </div>
    </div>
  );
}
