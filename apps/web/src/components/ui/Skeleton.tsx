import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface SkeletonProps {
  className?: string;
  variant?: 'text' | 'card' | 'circle' | 'rect';
}

export function Skeleton({ className, variant = 'rect' }: SkeletonProps) {
  const variants = {
    text: 'h-4 w-full rounded',
    card: 'h-32 w-full rounded-2xl',
    circle: 'h-12 w-12 rounded-full',
    rect: 'h-20 w-full rounded-xl',
  };

  return (
    <motion.div
      className={cn('skeleton', variants[variant], className)}
      animate={{ opacity: [0.5, 0.8, 0.5] }}
      transition={{ duration: 1.5, repeat: Infinity }}
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="stat-card">
      <Skeleton variant="text" className="w-24 mb-3" />
      <Skeleton variant="text" className="w-16 h-8 mb-2" />
      <Skeleton variant="text" className="w-32 h-3" />
    </div>
  );
}

export function EventCardSkeleton() {
  return (
    <div className="glass-card">
      <Skeleton className="h-40 mb-4" />
      <Skeleton variant="text" className="w-3/4 mb-2" />
      <Skeleton variant="text" className="w-1/2 h-3" />
    </div>
  );
}

export function GallerySkeleton() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {Array.from({ length: 12 }).map((_, i) => (
        <Skeleton key={i} className="aspect-square" />
      ))}
    </div>
  );
}
