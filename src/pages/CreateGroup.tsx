import { useState } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { ArrowLeft, Users, Utensils, AlertCircle } from 'lucide-react';
import { springEase } from '../components/MotionPrimitives';

export default function CreateGroup() {
  const [name, setName] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a group name.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data: { user }, error: userErr } = await supabase.auth.getUser();
      if (userErr || !user) {
        setError('You must be logged in to create a group.');
        setLoading(false);
        return;
      }

      const displayName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split('@')[0] ||
        'Host';
      const avatarUrl =
        user.user_metadata?.avatar_url || user.user_metadata?.picture || null;

      // Ensure profile exists (handles users created before DB trigger or via Google OAuth)
      const { error: profileErr } = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            name: displayName,
            email: user.email,
            avatar_url: avatarUrl,
          },
          { onConflict: 'id' }
        );

      if (profileErr) {
        throw new Error(profileErr.message);
      }

      const { data, error: insertError } = await supabase
        .from('groups')
        .insert([
          {
            host_id: user.id,
            name: trimmedName,
            restaurant_name: restaurantName.trim() || null,
          },
        ])
        .select()
        .single();

      if (insertError) throw insertError;

      if (data) {
        navigate(`/groups/${data.id}/members`);
      }
    } catch (err: any) {
      console.error('Create group error:', err);
      setError(err.message || 'Failed to create group.');
      setLoading(false);
    }
  };

  return (
    <Layout>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: springEase }}
        className="flex flex-col gap-6 pt-2 max-w-2xl mx-auto w-full"
      >
        <div className="flex items-center gap-4 px-1">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-card shadow-neu-sm transition-all hover:shadow-neu-inner-sm text-text-secondary hover:text-text-main"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-text-main font-display">
              Create New Group
            </h2>
            <p className="text-xs text-text-secondary">
              Create a dining circle, then add members before splitting bills.
            </p>
          </div>
        </div>

        <div className="rounded-3xl bg-card p-6 sm:p-8 shadow-neu-outer">
          <form onSubmit={handleCreateGroup} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-text-secondary flex items-center gap-1.5">
                <Users className="h-4 w-4 text-primary" />
                <span>
                  Group Name <span className="text-danger">*</span>
                </span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-2xl border-none bg-card p-4 shadow-neu-inner outline-none transition-all focus:shadow-neu-inner-sm text-sm sm:text-base"
                placeholder="e.g. Munnar Trip, Sunday Dinner"
                required
                autoFocus
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-text-secondary flex items-center gap-1.5">
                <Utensils className="h-4 w-4 text-primary" />
                <span>
                  Restaurant / Location{' '}
                  <span className="font-normal opacity-70">(Optional)</span>
                </span>
              </label>
              <input
                type="text"
                value={restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
                className="rounded-2xl border-none bg-card p-4 shadow-neu-inner outline-none transition-all focus:shadow-neu-inner-sm text-sm sm:text-base"
                placeholder="e.g. Kerala, Cafe Mocha"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-2xl bg-danger/10 p-3.5 text-xs sm:text-sm text-danger font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <motion.button
              type="submit"
              disabled={loading || !name.trim()}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className="mt-2 rounded-2xl bg-primary py-4 text-base sm:text-lg font-bold text-white shadow-neu-sm transition-all hover:bg-primary-hover hover:shadow-neu-glow disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create Group & Add Members'}
            </motion.button>
          </form>
        </div>
      </motion.div>
    </Layout>
  );
}
