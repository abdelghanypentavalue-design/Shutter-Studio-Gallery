import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Camera, Mail, Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthStore } from '@/stores';
import { toast } from '@/stores/toast';
import { api } from '@/lib/api';
import { STATIC_AUTH } from '@shutter-studio/shared';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { setSession } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (email !== STATIC_AUTH.email || password !== STATIC_AUTH.password) {
        setError('Invalid email or password');
        return;
      }

      const response = await api.auth.login(email, password);
      setSession({
        token: response.data.token,
        email: response.data.email,
        expires_at: response.data.expires_at,
      });
      toast.success('Welcome back!', 'Signed in successfully.');
      // Preload dashboard chunks for faster navigation
      void import('@/pages/dashboard/OverviewPage');
      void import('@/pages/dashboard/EventsPage');
      navigate('/dashboard');
    } catch (err) {
      const message = (err as Error).message;
      setError(message);
      toast.error('Sign in failed', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-neon-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-neon-500/10 rounded-full blur-3xl" />
      </div>

      <motion.div
        className="w-full max-w-md relative"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <div className="text-center mb-8">
          <motion.div
            className="inline-flex p-4 rounded-2xl bg-gradient-to-br from-neon-600 to-neon-500 shadow-neon-lg mb-6"
            animate={{ boxShadow: ['0 0 20px rgba(139,92,246,0.3)', '0 0 40px rgba(139,92,246,0.5)', '0 0 20px rgba(139,92,246,0.3)'] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <Camera className="w-10 h-10 text-white" />
          </motion.div>
          <h1 className="text-3xl font-bold text-white mb-2">Welcome Back</h1>
          <p className="text-slate-400">Sign in to Shutter Studio Gallery</p>
        </div>

        <form onSubmit={handleSubmit} className="glass-card space-y-5">
          {error && (
            <motion.div
              className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              {error}
            </motion.div>
          )}

          <div className="relative">
            <Mail className="absolute left-4 top-[42px] w-4 h-4 text-slate-500" />
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="abdelghany@admin.com"
              className="pl-11"
              required
            />
          </div>

          <div className="relative">
            <Lock className="absolute left-4 top-[42px] w-4 h-4 text-slate-500" />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="pl-11"
              required
            />
          </div>

          <Button type="submit" className="w-full" loading={loading}>
            Sign In
          </Button>
        </form>
      </motion.div>
    </div>
  );
}
