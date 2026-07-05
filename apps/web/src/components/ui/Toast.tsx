import { memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useToastStore, type ToastType } from '@/stores/toast';
import { cn } from '@/lib/utils';

const icons: Record<ToastType, typeof CheckCircle> = {
  success: CheckCircle,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
};

const styles: Record<ToastType, string> = {
  success: 'border-emerald-500/30 bg-emerald-500/10',
  error: 'border-red-500/30 bg-red-500/10',
  info: 'border-neon-500/30 bg-neon-500/10',
  warning: 'border-amber-500/30 bg-amber-500/10',
};

const iconColors: Record<ToastType, string> = {
  success: 'text-emerald-400',
  error: 'text-red-400',
  info: 'text-neon-400',
  warning: 'text-amber-400',
};

export const ToastContainer = memo(function ToastContainer() {
  const { toasts, remove } = useToastStore();

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-3 max-w-sm w-full pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = icons[t.type];
          return (
            <motion.div
              key={t.id}
              className={cn('glass-card p-4 pointer-events-auto border', styles[t.type])}
              initial={{ opacity: 0, x: 80, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 80, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              role="alert"
            >
              <div className="flex gap-3">
                <Icon className={cn('w-5 h-5 flex-shrink-0 mt-0.5', iconColors[t.type])} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-white text-sm">{t.title}</p>
                  {t.message && <p className="text-slate-400 text-xs mt-1">{t.message}</p>}
                </div>
                <button
                  onClick={() => remove(t.id)}
                  className="text-slate-500 hover:text-white flex-shrink-0"
                  aria-label="Dismiss"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
});
