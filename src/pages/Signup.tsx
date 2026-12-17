import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, User, Mail, Lock, Sparkles, CheckCircle2 } from 'lucide-react';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { springEase } from '../components/MotionPrimitives';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        navigate('/dashboard', { replace: true });
      }
    });
  }, [navigate]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMessage(null);

    const { error: signUpError, data } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
        },
      },
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    if (data?.session) {
      navigate('/dashboard');
    } else if (data?.user) {
      setInfoMessage('Account created! Please check your email to verify your account, then sign in.');
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-8 sm:p-8 bg-background overflow-hidden">
      {/* Ambient Blobs */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />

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
              Your dining circles, <br />
              <span className="text-primary">organized effortlessly.</span>
            </h1>
            <p className="mt-3 text-sm text-text-secondary leading-relaxed max-w-md">
              Create your host account in seconds with Google or email and start splitting bills fairly with friends, roommates, or travel crews.
            </p>
          </div>

          <div className="flex flex-col gap-3 max-w-md text-xs text-text-secondary">
            {[
              'Zero manual calculations for shared & solo dishes',
              'Live guest bill links — friends don’t need an account',
              'Complete settlement analytics & WhatsApp reminders',
            ].map((item, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + idx * 0.08 }}
                className="flex items-center gap-2.5 rounded-2xl bg-card p-3.5 shadow-neu-sm font-semibold text-text-main"
              >
                <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                <span>{item}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Sign Up Card */}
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
              <span>Free Host Account</span>
            </div>
          </div>

          <div className="text-center mb-6">
            <div className="lg:hidden flex items-center justify-center gap-2 mb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white font-brand text-xl font-bold shadow-neu-sm">
                SB
              </div>
              <span className="font-brand text-2xl font-bold text-primary">SplitBill</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-text-main font-display">Create Account</h2>
            <p className="text-xs sm:text-sm text-text-secondary mt-1">
              Start hosting and settling bills seamlessly.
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

          <form onSubmit={handleSignup} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-text-secondary">Full Name</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary/70" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-2xl border-none bg-card py-3.5 pl-10 pr-4 text-sm shadow-neu-inner outline-none transition-all focus:shadow-neu-inner-sm"
                  placeholder="Your Name"
                  required
                />
              </div>
            </div>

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
                  placeholder="Min. 6 characters"
                  required
                  minLength={6}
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
            {infoMessage && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl bg-success/10 p-3 text-xs text-success text-center font-semibold"
              >
                {infoMessage}
              </motion.div>
            )}

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className="mt-2 rounded-2xl bg-primary py-3.5 text-base font-bold text-white shadow-neu-sm transition-all hover:bg-primary-hover hover:shadow-neu-inner-sm disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </motion.button>
          </form>

          <p className="mt-6 text-center text-xs sm:text-sm text-text-secondary">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-primary hover:underline">
              Sign In
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
