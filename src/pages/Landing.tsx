import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { Utensils, DollarSign, ArrowRight, QrCode, Sparkles, CheckCircle2, Users, X } from 'lucide-react';
import { springEase, StaggerGrid, StaggerCard } from '../components/MotionPrimitives';

export default function Landing() {
  const [user, setUser] = useState<any>(null);
  const [quickCode, setQuickCode] = useState('');
  const [showJoinModal, setShowJoinModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });
  }, []);

  const handleQuickJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickCode.trim();
    if (!clean) return;

    if (clean.includes('/sessions/')) {
      const sessionId = clean.split('/sessions/')[1]?.split('/')[0]?.split('?')[0]?.trim();
      if (!sessionId) return;
      navigate(`/sessions/${sessionId}/view`);
    } else {
      navigate(`/sessions/${clean}/view`);
    }
  };

  return (
    <div className="relative min-h-screen bg-background text-text-main font-sans selection:bg-primary selection:text-white flex flex-col justify-between overflow-x-hidden">
      {/* Ambient Background Glow */}
      <div className="pointer-events-none fixed -top-32 right-0 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none fixed bottom-0 -left-24 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />

      {/* Top Navbar */}
      <header className="relative z-10 px-4 sm:px-6 lg:px-8 py-4 sm:py-5 flex items-center justify-between max-w-6xl mx-auto w-full">
        <Link to="/" className="flex items-center gap-2 sm:gap-2.5 group">
          <motion.div
            whileHover={{ rotate: -6, scale: 1.06 }}
            className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-primary text-white font-brand text-xl sm:text-2xl font-bold shadow-neu-sm"
          >
            SB
          </motion.div>
          <span className="font-brand text-2xl sm:text-3xl font-bold tracking-wide text-primary">
            SplitBill
          </span>
        </Link>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {user ? (
            <Link
              to="/dashboard"
              className="rounded-2xl bg-primary px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-neu-sm transition-all hover:bg-primary-hover hover:shadow-neu-inner-sm"
            >
              Dashboard &rarr;
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-2xl bg-card px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold text-text-main shadow-neu-sm transition-all hover:shadow-neu-inner-sm"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className="hidden sm:inline-flex rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-white shadow-neu-sm transition-all hover:bg-primary-hover hover:shadow-neu-inner-sm"
              >
                Get Started
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 flex-1 flex flex-col justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12 max-w-6xl mx-auto w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Copy */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: springEase }}
            className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.08 }}
              className="inline-flex items-center gap-2 rounded-2xl bg-card px-4 py-2 text-xs font-bold text-primary shadow-neu-inner mb-5"
            >
              <Sparkles className="h-4 w-4" />
              Zero-Math Restaurant Bill Splitting
            </motion.div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-text-main font-display leading-[1.12]">
              Split the food. <br />
              <span className="text-primary">Not the friendship.</span>
            </h1>

            <p className="mt-5 max-w-xl text-sm sm:text-base lg:text-lg text-text-secondary leading-relaxed">
              The cleanest way to itemize dishes, divide shared appetizers, distribute GST &amp; tips fairly, and settle instantly with Indian UPI &amp; WhatsApp.
            </p>

            {/* Action CTAs */}
            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3.5 w-full sm:w-auto">
              {user ? (
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    to="/dashboard"
                    className="flex items-center justify-center gap-2 rounded-2xl bg-primary px-7 py-4 text-base sm:text-lg font-bold text-white shadow-neu-sm transition-all hover:bg-primary-hover hover:shadow-neu-glow"
                  >
                    <span>Go to Dashboard</span>
                    <ArrowRight className="h-5 w-5" />
                  </Link>
                </motion.div>
              ) : (
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    to="/login"
                    className="flex items-center justify-center gap-2 rounded-2xl bg-primary px-7 py-4 text-base sm:text-lg font-bold text-white shadow-neu-sm transition-all hover:bg-primary-hover hover:shadow-neu-glow"
                  >
                    <span>Host a Bill</span>
                    <ArrowRight className="h-5 w-5" />
                  </Link>
                </motion.div>
              )}

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setShowJoinModal(true)}
                className="flex items-center justify-center gap-2 rounded-2xl bg-card px-7 py-4 text-base sm:text-lg font-semibold text-text-main shadow-neu-sm transition-all hover:shadow-neu-inner-sm hover:text-primary"
              >
                <QrCode className="h-5 w-5 text-primary" />
                <span>Join with Code</span>
              </motion.button>
            </div>
          </motion.div>

          {/* Right Live Preview Card (Looks awesome on Laptop & Tablet/Phone) */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.12, ease: springEase }}
            className="lg:col-span-5 w-full max-w-md mx-auto"
          >
            <div className="rounded-3xl bg-card p-5 sm:p-6 shadow-neu-outer flex flex-col gap-4 animate-float-slow">
              <div className="flex items-center justify-between border-b border-text-secondary/10 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                    Live Table Preview
                  </span>
                  <h3 className="text-lg font-bold font-display text-text-main">
                    Weekend Dinner @ Toit
                  </h3>
                </div>
                <span className="rounded-xl bg-success/15 px-2.5 py-1 text-xs font-bold text-success">
                  ₹2,460
                </span>
              </div>

              <div className="flex flex-col gap-2.5 text-xs">
                {[
                  { name: 'Sabari', items: 'Biryani + 1/3 Naan', amount: '₹840', paid: true },
                  { name: 'Mahes', items: 'Paneer Tikka + 1/3 Naan', amount: '₹790', paid: true },
                  { name: 'Saran', items: 'Pasta + Cold Coffee', amount: '₹830', paid: false },
                ].map((person) => (
                  <div
                    key={person.name}
                    className="flex items-center justify-between rounded-2xl bg-card p-3 shadow-neu-inner-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/15 text-primary font-brand font-bold text-lg">
                        {person.name[0]}
                      </div>
                      <div>
                        <p className="font-bold text-text-main">{person.name}</p>
                        <p className="text-[10px] text-text-secondary">{person.items}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold font-display text-primary">{person.amount}</p>
                      <span
                        className={`text-[10px] font-bold inline-flex items-center gap-0.5 ${
                          person.paid ? 'text-success' : 'text-warning'
                        }`}
                      >
                        {person.paid ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" /> Paid
                          </>
                        ) : (
                          'Pending UPI'
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px] text-text-secondary">
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-primary" /> 3 Diners • GST split proportionally
                </span>
                <span className="font-bold text-primary">UPI Ready</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Feature Highlights Grid */}
        <StaggerGrid className="mt-12 sm:mt-16 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 w-full text-left">
          <StaggerCard className="rounded-3xl bg-card p-6 shadow-neu-outer flex flex-col gap-3 transition-shadow hover:shadow-neu-inner-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Utensils className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-base text-text-main font-display">Itemized Sharing</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              Didn't drink? Only shared the nachos? Assign each dish exactly to who ate it with one tap.
            </p>
          </StaggerCard>

          <StaggerCard className="rounded-3xl bg-card p-6 shadow-neu-outer flex flex-col gap-3 transition-shadow hover:shadow-neu-inner-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <DollarSign className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-base text-text-main font-display">Proportional Tax &amp; GST</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              GST, service charges, and discounts are distributed proportionally according to what each diner ordered.
            </p>
          </StaggerCard>

          <StaggerCard className="rounded-3xl bg-card p-6 shadow-neu-outer flex flex-col gap-3 transition-shadow hover:shadow-neu-inner-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <QrCode className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-base text-text-main font-display">Instant UPI QR</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              Guests scan your bill QR code to open their personal check and pay directly via GPay, PhonePe, or Paytm.
            </p>
          </StaggerCard>
        </StaggerGrid>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-6 text-center text-xs text-text-secondary border-t border-text-secondary/10">
        SplitBill &copy; {new Date().getFullYear()} • Smart Restaurant Bill Splitting
      </footer>

      {/* Join Bill Modal */}
      <AnimatePresence>
        {showJoinModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.22, ease: springEase }}
              className="w-full max-w-sm rounded-3xl bg-card p-6 sm:p-8 shadow-neu-outer text-left"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xl font-bold font-display text-text-main">
                  Join Bill Session
                </h3>
                <button
                  type="button"
                  onClick={() => setShowJoinModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-card text-text-secondary hover:text-text-main shadow-neu-sm"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-text-secondary mb-4">
                Enter the Session ID or paste the link shared by your host:
              </p>

              <form onSubmit={handleQuickJoin} className="flex flex-col gap-4">
                <input
                  type="text"
                  value={quickCode}
                  onChange={(e) => setQuickCode(e.target.value)}
                  placeholder="Paste session code or URL"
                  required
                  autoFocus
                  className="rounded-2xl border-none bg-card p-4 text-xs shadow-neu-inner outline-none"
                />

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowJoinModal(false)}
                    className="rounded-2xl bg-card px-4 py-2.5 text-xs font-semibold text-text-secondary shadow-neu-sm hover:text-text-main"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-2xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-neu-sm hover:bg-primary-hover"
                  >
                    View Bill
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
