import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import Layout from '../components/Layout';
import { formatCurrency } from '../lib/utils';
import { StaggerGrid, StaggerCard, springEase } from '../components/MotionPrimitives';
import { 
  Users, 
  Receipt, 
  Play, 
  ChevronRight, 
  Calendar, 
  Utensils, 
  Plus,
  Sparkles,
  TrendingUp,
  BarChart3,
  AlertCircle,
  X
} from 'lucide-react';

interface SessionItem {
  id: string;
  restaurant_name: string | null;
  table_number: string | null;
  status: string;
  grand_total: number;
  created_at: string;
}

interface GroupMember {
  id: string;
  name: string;
  phone: string | null;
}

interface GroupWithSessions {
  id: string;
  name: string;
  restaurant_name: string | null;
  created_at: string;
  group_members: GroupMember[];
  sessions: SessionItem[];
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [groups, setGroups] = useState<GroupWithSessions[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('Host');

  // Modal to ask for session name when starting bill session
  const [sessionModalGroup, setSessionModalGroup] = useState<GroupWithSessions | null>(null);
  const [sessionName, setSessionName] = useState('');
  const [sessionRestaurant, setSessionRestaurant] = useState('');
  const [sessionTable, setSessionTable] = useState('');
  const [selectedAttendeeIds, setSelectedAttendeeIds] = useState<Set<string>>(new Set());
  const [quickMemberName, setQuickMemberName] = useState('');
  const [quickMemberPhone, setQuickMemberPhone] = useState('');
  const [addingQuickMember, setAddingQuickMember] = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  const [hostUpiDefault, setHostUpiDefault] = useState('host@upi');
  const [hostQrDefault, setHostQrDefault] = useState<string | null>(null);

  // Expanded groups tracking
  const [expandedGroupIds, setExpandedGroupIds] = useState<Set<string>>(new Set());

  const loadDashboardData = useCallback(async () => {
    try {
      setLoadError(null);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/login');
        return;
      }

      setUserName(
        user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          user.email?.split('@')[0] ||
          'Host'
      );

      // Optimized single joined query: fetch groups with their members and sessions together + host profile!
      const [groupsRes, profileRes] = await Promise.all([
        supabase
          .from('groups')
          .select(`
            *,
            group_members(id, name, phone),
            sessions(id, restaurant_name, table_number, status, grand_total, created_at)
          `)
          .eq('host_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('profiles')
          .select('upi_id, upi_qr_url')
          .eq('id', user.id)
          .single(),
      ]);

      if (groupsRes.error) throw groupsRes.error;
      if (profileRes.data?.upi_id) {
        setHostUpiDefault(profileRes.data.upi_id);
      }
      if (profileRes.data?.upi_qr_url) {
        setHostQrDefault(profileRes.data.upi_qr_url);
      }

      if (groupsRes.data) {
        // Sort nested sessions by created_at desc
        const formatted = groupsRes.data.map((g: any) => ({
          ...g,
          group_members: g.group_members || [],
          sessions: (g.sessions || []).sort(
            (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          ),
        }));
        setGroups(formatted);

        // Expand all groups by default
        setExpandedGroupIds(new Set(formatted.map((g: any) => g.id)));
      }
    } catch (err: any) {
      console.error('Failed to load dashboard:', err);
      setLoadError(err.message || 'Failed to load groups from database.');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const toggleGroupExpand = (groupId: string) => {
    setExpandedGroupIds((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  // Open the Start Session modal with defaults
  const handleOpenStartSessionModal = (grp: GroupWithSessions, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSessionModalGroup(grp);
    setSessionName('');
    setSessionRestaurant(grp.restaurant_name || '');
    setSessionTable('');
    setQuickMemberName('');
    setQuickMemberPhone('');
    setSelectedAttendeeIds(new Set(grp.group_members.map((m) => m.id)));
  };

  const handleQuickAddModalMember = async () => {
    if (!sessionModalGroup || !quickMemberName.trim()) return;
    setAddingQuickMember(true);
    try {
      const { data, error } = await supabase
        .from('group_members')
        .insert([
          {
            group_id: sessionModalGroup.id,
            name: quickMemberName.trim(),
            phone: quickMemberPhone.trim() || null,
            status: 'JOINED',
          },
        ])
        .select('id, name, phone')
        .single();

      if (error) throw error;
      if (data) {
        const updatedMembers = [...sessionModalGroup.group_members, data];
        const updatedGroup = { ...sessionModalGroup, group_members: updatedMembers };
        setSessionModalGroup(updatedGroup);
        setGroups((prev) => prev.map((g) => (g.id === updatedGroup.id ? updatedGroup : g)));
        setSelectedAttendeeIds((prev) => new Set([...prev, data.id]));
        setQuickMemberName('');
        setQuickMemberPhone('');
      }
    } catch (err: any) {
      alert(`Error adding member: ${err.message}`);
    } finally {
      setAddingQuickMember(false);
    }
  };

  // Create session with custom name & details
  const handleLaunchSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionModalGroup) return;

    const attendees = sessionModalGroup.group_members.filter((m) => selectedAttendeeIds.has(m.id));
    if (attendees.length === 0) {
      alert('Please add and select at least 1 member before creating a bill.');
      return;
    }

    setStartingSession(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/login');
        return;
      }

      const finalTitle = sessionName.trim()
        ? (sessionRestaurant.trim() ? `${sessionName.trim()} @ ${sessionRestaurant.trim()}` : sessionName.trim())
        : (sessionRestaurant.trim() || sessionModalGroup.name);

      const { data: newSession, error: sessErr } = await supabase
        .from('sessions')
        .insert([
          {
            group_id: sessionModalGroup.id,
            host_id: user.id,
            restaurant_name: finalTitle,
            table_number: sessionTable.trim() || null,
            currency: 'INR',
            status: 'DRAFT',
            subtotal: 0,
            grand_total: 0,
            tax_percent: 5.0,
            host_upi_id: hostUpiDefault,
            host_qr_url: hostQrDefault,
          },
        ])
        .select()
        .single();

      if (sessErr) throw sessErr;

      // Add selected members as participants in the session
      const participantRows = attendees.map((m) => ({
        session_id: newSession.id,
        group_member_id: m.id,
        status: 'JOINED',
      }));

      const { error: partErr } = await supabase.from('session_participants').insert(participantRows);
      if (partErr) throw partErr;

      // Navigate straight to the session workspace!
      navigate(`/sessions/${newSession.id}`);
    } catch (err: any) {
      alert(`Error starting session: ${err.message}`);
      setStartingSession(false);
    }
  };

  // Performance metrics computation
  const totalSessionsCount = groups.reduce((acc, g) => acc + g.sessions.length, 0);
  const totalAmountSettled = groups.reduce(
    (acc, g) => acc + g.sessions.reduce((sAcc, s) => sAcc + (s.grand_total || 0), 0),
    0
  );

  return (
    <Layout>
      <div className="flex flex-col gap-6 pt-2 pb-16">

        {/* Welcome Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-4xl font-bold font-display text-text-main leading-tight">
              Welcome back, <span className="font-brand text-3xl sm:text-4xl text-primary font-bold">{userName}</span>
            </h1>
            <p className="text-xs sm:text-sm text-text-secondary mt-1">
              All your dining circles and bills organized cleanly by group.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <Link
                to="/groups/new"
                className="flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-white shadow-neu-sm transition-all hover:bg-primary-hover hover:shadow-neu-glow"
              >
                <Plus className="h-4 w-4" />
                New Group
              </Link>
            </motion.div>
          </div>
        </div>

        {/* Performance Metrics Summary Bar */}
        <StaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StaggerCard className="rounded-2xl sm:rounded-3xl bg-card p-4 sm:p-5 shadow-neu-outer flex flex-col gap-1">
            <div className="flex items-center gap-2 text-text-secondary text-xs font-semibold">
              <Users className="h-4 w-4 text-primary" />
              <span>Groups</span>
            </div>
            <span className="text-xl sm:text-2xl font-bold font-display text-text-main">
              {groups.length}
            </span>
          </StaggerCard>

          <StaggerCard className="rounded-2xl sm:rounded-3xl bg-card p-4 sm:p-5 shadow-neu-outer flex flex-col gap-1">
            <div className="flex items-center gap-2 text-text-secondary text-xs font-semibold">
              <Receipt className="h-4 w-4 text-primary" />
              <span>Sessions</span>
            </div>
            <span className="text-xl sm:text-2xl font-bold font-display text-text-main">
              {totalSessionsCount}
            </span>
          </StaggerCard>

          <StaggerCard className="rounded-2xl sm:rounded-3xl bg-card p-4 sm:p-5 shadow-neu-outer flex flex-col gap-1">
            <div className="flex items-center gap-2 text-text-secondary text-xs font-semibold">
              <TrendingUp className="h-4 w-4 text-success" />
              <span>Total Billed</span>
            </div>
            <span className="text-lg sm:text-2xl font-bold font-display text-primary truncate">
              {formatCurrency(totalAmountSettled)}
            </span>
          </StaggerCard>

          <StaggerCard>
            <Link
              to="/analytics"
              className="h-full rounded-2xl sm:rounded-3xl bg-card p-4 sm:p-5 shadow-neu-outer hover:shadow-neu-inner transition-all flex flex-col justify-between gap-1 group border border-primary/20"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-primary">
                <span className="flex items-center gap-1.5">
                  <BarChart3 className="h-4 w-4" />
                  Ledger
                </span>
                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
              <div>
                <span className="text-sm sm:text-base font-bold font-display text-text-main group-hover:text-primary transition-colors block">
                  Settlements →
                </span>
                <span className="text-[10px] text-text-secondary font-medium block">
                  Track each person
                </span>
              </div>
            </Link>
          </StaggerCard>
        </StaggerGrid>

        {/* Groups Listing (Hierarchy: Groups -> Nested Sessions) */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base font-bold font-display text-text-main flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Your Dining Groups ({groups.length})
            </h2>
            <span className="text-xs text-text-secondary">
              Sessions listed inside each group
            </span>
          </div>

          {loading ? (
            <div className="rounded-3xl bg-card p-12 text-center shadow-neu-inner">
              <div className="h-8 w-8 mx-auto animate-spin rounded-full border-4 border-primary border-t-transparent" />
              <p className="text-xs text-text-secondary mt-3 font-medium">Loading groups &amp; bills...</p>
            </div>
          ) : loadError ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl bg-card p-8 text-center shadow-neu-outer border border-danger/20">
              <AlertCircle className="h-10 w-10 text-danger" />
              <h3 className="font-bold text-base text-text-main font-display">Could not load groups</h3>
              <p className="text-xs text-danger font-medium max-w-md">{loadError}</p>
              <button
                onClick={loadDashboardData}
                className="rounded-2xl bg-primary px-5 py-2.5 text-xs font-bold text-white shadow-neu-sm hover:bg-primary-hover"
              >
                Retry
              </button>
            </div>
          ) : groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-3xl bg-card p-10 text-center shadow-neu-inner">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Users className="h-7 w-7" />
              </div>
              <div className="max-w-sm">
                <h3 className="font-bold text-lg text-text-main font-display">No groups created yet</h3>
                <p className="text-xs text-text-secondary mt-1">
                  Create your first group (e.g. Friends, Roommates, Office Crew) to start itemizing and splitting restaurant checks.
                </p>
              </div>
              <Link
                to="/groups/new"
                className="rounded-2xl bg-primary px-6 py-3 text-sm font-bold text-white shadow-neu-sm hover:bg-primary-hover"
              >
                Create First Group
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {groups.map((group) => {
                const isExpanded = expandedGroupIds.has(group.id);
                const memberCount = group.group_members.length;
                const sessionCount = group.sessions.length;

                return (
                  <div
                    key={group.id}
                    className="rounded-3xl bg-card p-5 sm:p-6 shadow-neu-outer transition-all flex flex-col gap-4"
                  >
                    {/* Group Header Row */}
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div 
                        className="flex items-center gap-3.5 cursor-pointer flex-1 min-w-[200px]"
                        onClick={() => toggleGroupExpand(group.id)}
                      >
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-primary/30 text-primary font-brand text-2xl font-bold shadow-neu-inner">
                          {group.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-lg sm:text-xl font-bold font-display text-text-main flex items-center gap-2">
                            <span>{group.name}</span>
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                              {sessionCount} {sessionCount === 1 ? 'bill' : 'bills'}
                            </span>
                          </h3>
                          <div className="flex items-center gap-3 text-xs text-text-secondary mt-0.5">
                            {group.restaurant_name && (
                              <span className="flex items-center gap-1">
                                <Utensils className="h-3 w-3 text-primary" />
                                {group.restaurant_name}
                              </span>
                            )}
                            <span>•</span>
                            <span className="font-medium text-text-main">
                              {memberCount} {memberCount === 1 ? 'member' : 'members'}
                            </span>
                          </div>
                        </div>
                      </div>

                    {/* Group Action Buttons */}
                      <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-end">
                        <motion.button
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={(e) => handleOpenStartSessionModal(group, e)}
                          className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 rounded-2xl bg-primary px-4 py-2.5 text-xs font-bold text-white shadow-neu-sm hover:bg-primary-hover hover:shadow-neu-inner-sm transition-all"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>Start Bill</span>
                        </motion.button>

                        <Link
                          to={`/groups/${group.id}/members`}
                          className="flex items-center gap-1 rounded-2xl bg-card px-3.5 py-2.5 text-xs font-semibold text-text-secondary shadow-neu-sm hover:shadow-neu-inner-sm hover:text-text-main transition-all"
                          title="Manage Group Members"
                        >
                          <Users className="h-3.5 w-3.5" />
                          <span>Members</span>
                        </Link>

                        <button
                          onClick={() => toggleGroupExpand(group.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-card text-text-secondary shadow-neu-sm hover:shadow-neu-inner-sm transition-transform shrink-0"
                          title={isExpanded ? 'Collapse sessions' : 'Expand sessions'}
                        >
                          <ChevronRight
                            className={`h-4 w-4 transition-transform duration-200 ${
                              isExpanded ? 'rotate-90 text-primary' : ''
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Nested Sessions for this Group (Collapsible) */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.24, ease: springEase }}
                          className="overflow-hidden"
                        >
                          <div className="pt-3 border-t border-text-secondary/10 flex flex-col gap-2.5">
                            <span className="text-xs font-bold text-text-secondary uppercase tracking-wider px-1">
                              Sessions for {group.name}
                            </span>

                            {group.sessions.length === 0 ? (
                              <div className="rounded-2xl bg-card p-4 text-center shadow-neu-inner flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="text-text-secondary">
                                  No bills split for this group yet.
                                </span>
                                <button
                                  onClick={(e) => handleOpenStartSessionModal(group, e)}
                                  className="font-bold text-primary hover:underline"
                                >
                                  + Start First Bill Session
                                </button>
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {group.sessions.map((sess) => (
                                  <Link
                                    key={sess.id}
                                    to={`/sessions/${sess.id}`}
                                    className="flex items-center justify-between rounded-2xl bg-card p-3.5 px-4 shadow-neu-sm hover:shadow-neu-inner-sm hover:-translate-y-0.5 transition-all group/sess"
                                  >
                                    <div className="min-w-0 pr-2">
                                      <div className="font-bold text-sm text-text-main group-hover/sess:text-primary transition-colors truncate">
                                        {sess.restaurant_name || 'Restaurant Bill'}
                                      </div>
                                      <div className="flex items-center gap-2 text-[11px] text-text-secondary mt-0.5">
                                        <span className="flex items-center gap-1">
                                          <Calendar className="h-3 w-3" />
                                          {new Date(sess.created_at).toLocaleDateString()}
                                        </span>
                                        {sess.table_number && <span className="truncate">• {sess.table_number}</span>}
                                      </div>
                                    </div>

                                    <div className="text-right shrink-0">
                                      <div className="font-bold text-sm text-primary font-display">
                                        {formatCurrency(sess.grand_total)}
                                      </div>
                                      <span
                                        className={`text-[10px] font-bold px-2 py-0.5 rounded-lg inline-block mt-0.5 ${
                                          sess.status === 'COMPLETED'
                                            ? 'bg-success/15 text-success'
                                            : sess.status === 'LOCKED'
                                            ? 'bg-warning/15 text-warning'
                                            : 'bg-primary/15 text-primary'
                                        }`}
                                      >
                                        {sess.status}
                                      </span>
                                    </div>
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Modal: Ask for Session Name when Starting Session */}
        <AnimatePresence>
          {sessionModalGroup && (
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
                className="w-full max-w-md rounded-3xl bg-card p-6 sm:p-8 shadow-neu-outer max-h-[90vh] overflow-y-auto"
              >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xl font-bold font-display text-text-main">
                    Start Bill Session
                  </h3>
                  <p className="text-xs text-text-secondary">
                    Group: <strong>{sessionModalGroup.name}</strong>
                  </p>
                </div>

                <button
                  onClick={() => setSessionModalGroup(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-card text-text-secondary hover:text-text-main shadow-neu-sm"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleLaunchSession} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-text-secondary">
                    Session Name / Event <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    value={sessionName}
                    onChange={(e) => setSessionName(e.target.value)}
                    placeholder="e.g. Sunday Brunch, Team Lunch, Birthday Party"
                    required
                    autoFocus
                    className="rounded-2xl border-none bg-card p-3.5 text-sm shadow-neu-inner outline-none transition-all focus:shadow-neu-inner-sm"
                  />
                  <p className="text-[11px] text-text-secondary">
                    Helps you and your diners identify this specific bill.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-text-secondary">
                      Restaurant / Venue
                    </label>
                    <input
                      type="text"
                      value={sessionRestaurant}
                      onChange={(e) => setSessionRestaurant(e.target.value)}
                      placeholder="e.g. Toit, Cafe Mocha"
                      className="rounded-2xl border-none bg-card p-3 text-xs shadow-neu-inner outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-text-secondary">
                      Table / Note
                    </label>
                    <input
                      type="text"
                      value={sessionTable}
                      onChange={(e) => setSessionTable(e.target.value)}
                      placeholder="e.g. Table 4"
                      className="rounded-2xl border-none bg-card p-3 text-xs shadow-neu-inner outline-none"
                    />
                  </div>
                </div>

                {/* Mandatory Members Selection & Quick Add */}
                <div className="flex flex-col gap-2.5 rounded-2xl bg-card p-3.5 shadow-neu-inner">
                  <div className="flex items-center justify-between text-xs font-bold text-text-secondary">
                    <span>
                      Attending Members ({selectedAttendeeIds.size}/{sessionModalGroup.group_members.length}){' '}
                      <span className="text-danger">*</span>
                    </span>
                    {sessionModalGroup.group_members.length > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedAttendeeIds(new Set(sessionModalGroup.group_members.map((m) => m.id)))
                        }
                        className="text-primary hover:underline text-[11px]"
                      >
                        Select All
                      </button>
                    ) : (
                      <Link
                        to={`/groups/${sessionModalGroup.id}/members`}
                        className="text-primary hover:underline text-[11px]"
                      >
                        Manage Group →
                      </Link>
                    )}
                  </div>

                  {sessionModalGroup.group_members.length === 0 ? (
                    <div className="flex items-start gap-2 rounded-xl bg-warning/10 border border-warning/30 p-2.5 text-xs font-medium text-warning">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        Adding at least 1 member is mandatory before creating a bill. Add a member below to continue.
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {sessionModalGroup.group_members.map((m) => {
                          const isSelected = selectedAttendeeIds.has(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                setSelectedAttendeeIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(m.id)) next.delete(m.id);
                                  else next.add(m.id);
                                  return next;
                                });
                              }}
                              className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition-all ${
                                isSelected
                                  ? 'bg-primary text-white shadow-neu-inner-sm'
                                  : 'bg-card text-text-secondary shadow-neu-sm'
                              }`}
                            >
                              {m.name}
                            </button>
                          );
                        })}
                      </div>

                      {selectedAttendeeIds.size === 0 && (
                        <div className="flex items-center gap-2 rounded-xl bg-warning/10 border border-warning/30 p-2 text-[11px] font-medium text-warning">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>Select at least 1 member to start this bill.</span>
                        </div>
                      )}
                    </>
                  )}

                  {/* Quick-Add Member inside modal */}
                  <div className="flex items-center gap-1.5 pt-2 border-t border-text-secondary/10">
                    <input
                      type="text"
                      value={quickMemberName}
                      onChange={(e) => setQuickMemberName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleQuickAddModalMember();
                        }
                      }}
                      placeholder="+ Member Name"
                      className="flex-1 min-w-0 rounded-xl border-none bg-card p-2 px-2.5 text-xs shadow-neu-inner outline-none"
                    />
                    <input
                      type="tel"
                      value={quickMemberPhone}
                      onChange={(e) => setQuickMemberPhone(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleQuickAddModalMember();
                        }
                      }}
                      placeholder="Phone (Opt.)"
                      className="w-24 rounded-xl border-none bg-card p-2 px-2.5 text-xs shadow-neu-inner outline-none font-sans"
                    />
                    <button
                      type="button"
                      onClick={handleQuickAddModalMember}
                      disabled={addingQuickMember || !quickMemberName.trim()}
                      className="rounded-xl bg-card px-2.5 py-2 text-xs font-bold text-primary shadow-neu-sm hover:shadow-neu-inner-sm disabled:opacity-40 shrink-0"
                    >
                      {addingQuickMember ? '...' : '+ Add'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSessionModalGroup(null)}
                    className="flex-1 rounded-2xl bg-card py-3.5 text-xs font-semibold text-text-secondary shadow-neu-sm hover:text-text-main"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={startingSession || !sessionName.trim() || selectedAttendeeIds.size === 0}
                    className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 text-sm font-bold text-white shadow-neu-sm hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {startingSession
                      ? 'Launching...'
                      : selectedAttendeeIds.size === 0
                      ? 'Add Member First'
                      : 'Launch Session'}
                  </button>
                </div>
              </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </Layout>
  );
}
