import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Mail, Lock, Utensils, QrCode, Sparkles } from 'lucide-react';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { springEase } from '../components/MotionPrimitives';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const errDesc = searchParams.get('error_description');
    if (errDesc) {
      setError(errDesc);
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        navigate('/dashboard', { replace: true });
      }
    });
  }, [navigate, searchParams]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-8 sm:p-8 bg-background overflow-hidden">
      {/* Subtle Ambient Accent Blobs */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
        {/* Laptop Showcase Panel */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, ease: springEase }}
          className="hidden lg:flex flex-col gap-6 pr-4"
        >
          <Link to="/" className="inline-flex items-center gap-2.5 w-fit group">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-white font-brand text-2xl font-bold shadow-neu-sm group-hover:scale-105 transition-transform">
              SB
            </div>
            <span className="font-brand text-3xl font-bold text-primary tracking-wide">
              SplitBill
            </span>
          </Link>

          <div>
            <h1 className="text-4xl font-bold font-display text-text-main leading-tight">
              Split restaurant checks <br />
              <span className="text-primary">without the awkward math.</span>
            </h1>
            <p className="mt-3 text-sm text-text-secondary leading-relaxed max-w-md">
              Itemize dishes, assign exact portions, automatically distribute GST &amp; tips, and settle instantly over UPI &amp; WhatsApp.
            </p>
          </div>

          <div className="flex flex-col gap-3.5 max-w-md">
            <motion.div
              whileHover={{ x: 4 }}
              className="flex items-center gap-3.5 rounded-2xl bg-card p-4 shadow-neu-sm"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Utensils className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-text-main font-display">Per-Dish &amp; Portion Splitting</p>
                <p className="text-[11px] text-text-secondary">Everyone pays strictly for what they ate.</p>
              </div>
            </motion.div>

            <motion.div
              whileHover={{ x: 4 }}
              className="flex items-center gap-3.5 rounded-2xl bg-card p-4 shadow-neu-sm"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">
                <QrCode className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-text-main font-display">Instant UPI &amp; Live Settlement Ledger</p>
                <p className="text-[11px] text-text-secondary">Track paid &amp; pending balances across every circle.</p>
              </div>
            </motion.div>
          </div>
        </motion.div>

        {/* Sign In Card (Mobile & Desktop) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: springEase }}
          className="w-full max-w-md mx-auto rounded-3xl bg-card p-6 sm:p-8 shadow-neu-outer"
        >
          <div className="flex items-center justify-between mb-6">
            <Link
              to="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-card text-text-secondary shadow-neu-sm hover:shadow-neu-inner-sm hover:text-text-main transition-all"
              title="Back to Home"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>

            <div className="flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">
              <Sparkles className="h-3 w-3" />
              <span>Host Sign In</span>
            </div>
          </div>

          <div className="text-center mb-6">
            <div className="lg:hidden flex items-center justify-center gap-2 mb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white font-brand text-xl font-bold shadow-neu-sm">
                SB
              </div>
              <span className="font-brand text-2xl font-bold text-primary">SplitBill</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-text-main font-display">Welcome Back</h2>
            <p className="text-xs sm:text-sm text-text-secondary mt-1">
              Sign in to manage dining groups and live bills.
            </p>
          </div>

          {/* Continue with Google */}
          <GoogleSignInButton label="Continue with Google" onError={(msg) => setError(msg)} />

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-text-secondary/15" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
              or with email
            </span>
            <div className="h-px flex-1 bg-text-secondary/15" />
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-text-secondary">Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary/70" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-2xl border-none bg-card py-3.5 pl-10 pr-4 text-sm shadow-neu-inner outline-none transition-all focus:shadow-neu-inner-sm"
                  placeholder="host@example.com"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-text-secondary">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary/70" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-2xl border-none bg-card py-3.5 pl-10 pr-4 text-sm shadow-neu-inner outline-none transition-all focus:shadow-neu-inner-sm"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl bg-danger/10 p-3 text-xs text-danger text-center font-semibold"
              >
                {error}
              </motion.div>
            )}

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className="mt-2 rounded-2xl bg-primary py-3.5 text-base font-bold text-white shadow-neu-sm transition-all hover:bg-primary-hover hover:shadow-neu-inner-sm disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </motion.button>
          </form>

          <p className="mt-6 text-center text-xs sm:text-sm text-text-secondary">
            Don't have an account?{' '}
            <Link to="/signup" className="font-bold text-primary hover:underline">
              Create account
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
