import { type LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn, formatNumber } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: number | string;
  icon: LucideIcon;
  trend?: number;
  suffix?: string;
  className?: string;
  delay?: number;
}

export function StatCard({ title, value, icon: Icon, trend, suffix, className, delay = 0 }: StatCardProps) {
  return (
    <motion.div
      className={cn('stat-card', className)}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5 }}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="p-3 rounded-xl bg-neon-600/10 border border-neon-500/20">
          <Icon className="w-5 h-5 text-neon-400" />
        </div>
        {trend !== undefined && (
          <div className={cn('flex items-center gap-1 text-sm', trend >= 0 ? 'text-emerald-400' : 'text-red-400')}>
            {trend >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
      <p className="text-sm text-slate-400 mb-1">{title}</p>
      <p className="text-3xl font-bold text-white">
        {typeof value === 'number' ? formatNumber(value) : value}
        {suffix && <span className="text-lg text-slate-400 ml-1">{suffix}</span>}
      </p>
    </motion.div>
  );
}
