import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LogOut, BarChart3, LayoutDashboard, PlusCircle } from 'lucide-react';
import { springEase } from './MotionPrimitives';

export default function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const syncProfile = async (authUser: any) => {
      if (!authUser) return;
      const displayName =
        authUser.user_metadata?.full_name ||
        authUser.user_metadata?.name ||
        authUser.email?.split('@')[0] ||
        'Host';
      const avatarUrl =
        authUser.user_metadata?.avatar_url ||
        authUser.user_metadata?.picture ||
        null;

      try {
        await supabase
          .from('profiles')
          .upsert(
            {
              id: authUser.id,
              name: displayName,
              email: authUser.email,
              avatar_url: avatarUrl,
            },
            { onConflict: 'id', ignoreDuplicates: true }
          );
      } catch {
        // Non-blocking profile sync
      }
    };

    // Fast check local session first
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isMounted) return;
      if (session?.user) {
        setUser(session.user);
        setLoading(false);
        syncProfile(session.user);
      } else {
        // Fallback check user
        supabase.auth.getUser().then(({ data: { user } }) => {
          if (!isMounted) return;
          if (!user) {
            navigate('/login');
          } else {
            setUser(user);
            syncProfile(user);
          }
          setLoading(false);
        });
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!isMounted) return;
        if (event === 'SIGNED_OUT' || !session) {
          navigate('/login');
        } else {
          setUser(session.user);
          setLoading(false);
          if (event === 'SIGNED_IN') {
            syncProfile(session.user);
          }
        }
      }
    );

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [navigate]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center gap-3"
        >
          <div className="h-11 w-11 animate-spin rounded-full border-4 border-primary border-t-transparent shadow-neu-sm" />
          <span className="font-brand text-3xl font-bold text-primary">SplitBill</span>
        </motion.div>
      </div>
    );
  }

  if (!user) return null;

  const displayName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split('@')[0] ||
    'Host';
  const avatarUrl =
    user.user_metadata?.avatar_url || user.user_metadata?.picture || null;

  const isDashboard = location.pathname === '/dashboard';
  const isAnalytics =
    location.pathname === '/analytics' || location.pathname === '/settlements';
  const isNewSession = location.pathname === '/sessions/new';

  return (
    <div className="min-h-screen bg-background text-text-main font-sans selection:bg-primary selection:text-white pb-28 sm:pb-16">
      {/* Top Navbar (Optimized for Phone & Laptop) */}
      <header className="sticky top-0 z-50 glass-overlay shadow-neu-sm mb-4 sm:mb-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
          <Link to="/dashboard" className="flex items-center gap-2.5 group shrink-0">
            <motion.div
              whileHover={{ rotate: -6, scale: 1.06 }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-2xl bg-primary text-white font-brand text-xl sm:text-2xl font-bold shadow-neu-sm"
            >
              SB
            </motion.div>
            <span className="font-brand text-2xl sm:text-3xl font-bold text-primary tracking-wide">
              SplitBill
            </span>
          </Link>

          {/* Desktop/Tablet Navigation Pills */}
          <nav className="hidden sm:flex items-center gap-2 bg-card/70 p-1.5 rounded-2xl shadow-neu-inner">
            <Link
              to="/dashboard"
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                isDashboard
                  ? 'bg-card shadow-neu-sm text-primary'
                  : 'text-text-secondary hover:text-text-main'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </Link>

            <Link
              to="/sessions/new"
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                isNewSession
                  ? 'bg-primary text-white shadow-neu-sm'
                  : 'text-text-secondary hover:text-primary'
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>New Bill</span>
            </Link>

            <Link
              to="/analytics"
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                isAnalytics
                  ? 'bg-card shadow-neu-sm text-primary'
                  : 'text-text-secondary hover:text-text-main'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Analytics</span>
            </Link>
          </nav>

          {/* User Profile Pill & Logout */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="flex items-center gap-2 bg-card px-2.5 sm:px-3 py-1.5 rounded-xl shadow-neu-inner max-w-[140px] sm:max-w-[200px]">
              {avatarUrl && !avatarFailed ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-5 w-5 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary shrink-0">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="text-xs font-semibold text-text-secondary truncate">
                {displayName}
              </span>
            </div>

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-xl bg-card px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-text-secondary shadow-neu-sm transition-all hover:shadow-neu-inner-sm hover:text-danger"
              title="Log out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <motion.main
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: springEase }}
        className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8"
      >
        {children}
      </motion.main>

      {/* Mobile Bottom Navigation Bar (Phone Ergonomics) */}
      <nav className="sm:hidden fixed bottom-3 left-4 right-4 z-50 glass-overlay rounded-3xl shadow-neu-outer px-3 py-2 flex items-center justify-around border border-white/60 safe-bottom">
        <Link
          to="/dashboard"
          className={`flex flex-col items-center gap-0.5 rounded-2xl px-4 py-1.5 text-[11px] font-bold transition-all ${
            isDashboard ? 'text-primary bg-card shadow-neu-inner-sm' : 'text-text-secondary'
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          <span>Home</span>
        </Link>

        <Link
          to="/sessions/new"
          className="flex items-center gap-1.5 rounded-2xl bg-primary px-5 py-2.5 text-xs font-bold text-white shadow-neu-sm active:scale-95 transition-transform"
        >
          <PlusCircle className="h-4 w-4" />
          <span>New Bill</span>
        </Link>

        <Link
          to="/analytics"
          className={`flex flex-col items-center gap-0.5 rounded-2xl px-4 py-1.5 text-[11px] font-bold transition-all ${
            isAnalytics ? 'text-primary bg-card shadow-neu-inner-sm' : 'text-text-secondary'
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          <span>Ledger</span>
        </Link>
      </nav>
    </div>
  );
}
