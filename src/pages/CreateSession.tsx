import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import Layout from '../components/Layout';
import { ArrowLeft, Utensils, Users, Play, Plus, Check, AlertCircle, X, UserPlus } from 'lucide-react';

interface Group {
  id: string;
  name: string;
  restaurant_name: string | null;
}

interface GroupMember {
  id: string;
  name: string;
  phone: string | null;
}

interface PendingMember {
  tempId: string;
  name: string;
  phone: string | null;
  isHost?: boolean;
}

export default function CreateSession() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedGroupId = searchParams.get('groupId');

  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>(preselectedGroupId || '');
  const [restaurantName, setRestaurantName] = useState('');
  const [tableNumber, setTableNumber] = useState('');

  // Group members and selection
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [selectedMemberIds, setSelectedMemberIds] = useState<Set<string>>(new Set());
  const [pendingNewMembers, setPendingNewMembers] = useState<PendingMember[]>([]);
  const [hostDisplayName, setHostDisplayName] = useState<string>('Host (Me)');
  const [hostUpiDefault, setHostUpiDefault] = useState<string>('host@upi');
  const [hostQrDefault, setHostQrDefault] = useState<string | null>(null);

  // Quick new member
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberPhone, setNewMemberPhone] = useState('');

  // Quick new group creation toggle
  const [isCreatingNewGroup, setIsCreatingNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadGroups() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          navigate('/login');
          return;
        }
        if (!active) return;

        setHostDisplayName(
          user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.email?.split('@')[0] ||
            'Host (Me)'
        );

        const [groupsRes, profileRes] = await Promise.all([
          supabase
            .from('groups')
            .select('*')
            .eq('host_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('profiles')
            .select('upi_id, upi_qr_url')
            .eq('id', user.id)
            .single(),
        ]);

        if (!active) return;
        if (groupsRes.error) throw groupsRes.error;
        const data = groupsRes.data || [];
        setGroups(data);

        if (profileRes.data?.upi_id) {
          setHostUpiDefault(profileRes.data.upi_id);
        }
        if (profileRes.data?.upi_qr_url) {
          setHostQrDefault(profileRes.data.upi_qr_url);
        }

        if (preselectedGroupId) {
          setSelectedGroupId(preselectedGroupId);
        } else if (data.length > 0) {
          setSelectedGroupId(data[0].id);
        } else {
          setIsCreatingNewGroup(true);
        }
      } catch (err: any) {
        if (active) setError(err.message || 'Failed to load groups');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadGroups();
    return () => { active = false; };
  }, [navigate, preselectedGroupId]);

  // When selectedGroupId changes, fetch its members and update restaurant name default
  useEffect(() => {
    let active = true;
    if (!selectedGroupId || isCreatingNewGroup) {
      return;
    }

    const currentGroup = groups.find((g) => g.id === selectedGroupId);
    if (currentGroup && currentGroup.restaurant_name) {
      setRestaurantName((prev) => prev || currentGroup.restaurant_name || '');
    }

    async function loadMembers() {
      const { data, error } = await supabase
        .from('group_members')
        .select('*')
        .eq('group_id', selectedGroupId)
        .order('created_at', { ascending: true });

      if (active && !error && data) {
        setGroupMembers(data);
        // Default select all members
        setSelectedMemberIds(new Set(data.map((m) => m.id)));
      }
    }

    loadMembers();
    return () => { active = false; };
  }, [selectedGroupId, isCreatingNewGroup, groups]);

  const toggleMemberSelection = (id: string) => {
    setSelectedMemberIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAllMembers = () => {
    setSelectedMemberIds(new Set(groupMembers.map((m) => m.id)));
  };

  const handleQuickAddMember = async (e?: React.SyntheticEvent) => {
    if (e) e.preventDefault();
    const trimmedName = newMemberName.trim();
    if (!trimmedName) return;

    if (isCreatingNewGroup || groups.length === 0) {
      setPendingNewMembers((prev) => [
        ...prev,
        {
          tempId: `${Date.now()}-${Math.random()}`,
          name: trimmedName,
          phone: newMemberPhone.trim() || null,
        },
      ]);
      setNewMemberName('');
      setNewMemberPhone('');
      setError(null);
      return;
    }

    if (!selectedGroupId) return;

    try {
      const { data, error } = await supabase
        .from('group_members')
        .insert([
          {
            group_id: selectedGroupId,
            name: trimmedName,
            phone: newMemberPhone.trim() || null,
            status: 'JOINED',
          },
        ])
        .select()
        .single();

      if (error) throw error;
      if (data) {
        setGroupMembers((prev) => [...prev, data]);
        setSelectedMemberIds((prev) => new Set([...prev, data.id]));
        setNewMemberName('');
        setNewMemberPhone('');
        setError(null);
      }
    } catch (err: any) {
      setError(`Error adding member: ${err.message}`);
    }
  };

  const handleAddHostToPending = () => {
    if (pendingNewMembers.some((m) => m.isHost)) return;
    setPendingNewMembers((prev) => [
      {
        tempId: `host-${Date.now()}`,
        name: hostDisplayName,
        phone: null,
        isHost: true,
      },
      ...prev,
    ]);
    setError(null);
  };

  const handleRemovePendingMember = (tempId: string) => {
    setPendingNewMembers((prev) => prev.filter((m) => m.tempId !== tempId));
  };

  const isNewGroupMode = isCreatingNewGroup || groups.length === 0;
  const activeMemberCount = isNewGroupMode ? pendingNewMembers.length : selectedMemberIds.size;

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (activeMemberCount === 0) {
      setError('Please add and select at least 1 member before creating a bill.');
      return;
    }

    setSubmitting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/login');
        return;
      }

      let activeGroupId = selectedGroupId;
      let membersToAttach = Array.from(selectedMemberIds);

      // If user chose to create a new group on the fly
      if (isNewGroupMode || !activeGroupId) {
        if (!newGroupName.trim()) {
          setError('Please provide a name for the group.');
          setSubmitting(false);
          return;
        }

        if (pendingNewMembers.length === 0) {
          setError('Please add at least 1 member to the group before creating a bill.');
          setSubmitting(false);
          return;
        }

        const { data: newGroup, error: groupErr } = await supabase
          .from('groups')
          .insert([
            {
              host_id: user.id,
              name: newGroupName.trim(),
              restaurant_name: restaurantName.trim() || null,
            },
          ])
          .select()
          .single();

        if (groupErr) throw groupErr;
        activeGroupId = newGroup.id;

        const memberRows = pendingNewMembers.map((m) => ({
          group_id: activeGroupId,
          name: m.name,
          phone: m.phone,
          user_id: m.isHost ? user.id : null,
          status: 'JOINED',
        }));

        const { data: createdMembers, error: memErr } = await supabase
          .from('group_members')
          .insert(memberRows)
          .select();

        if (memErr) throw memErr;
        membersToAttach = (createdMembers || []).map((m) => m.id);
      }

      if (membersToAttach.length === 0) {
        setError('At least 1 member is required before creating a bill.');
        setSubmitting(false);
        return;
      }

      // 1. Create the session
      const { data: sessionData, error: sessionErr } = await supabase
        .from('sessions')
        .insert([
          {
            group_id: activeGroupId,
            host_id: user.id,
            restaurant_name: restaurantName.trim() || 'Restaurant Bill',
            table_number: tableNumber.trim() || null,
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

      if (sessionErr) throw sessionErr;

      // 2. Add selected members as participants
      const participantRows = membersToAttach.map((memberId) => ({
        session_id: sessionData.id,
        group_member_id: memberId,
        status: 'JOINED',
      }));

      const { error: partErr } = await supabase
        .from('session_participants')
        .insert(participantRows);

      if (partErr) throw partErr;

      // Done! Redirect to the session workspace
      navigate(`/sessions/${sessionData.id}`);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to start session');
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            <p className="text-text-secondary font-medium">Preparing session...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex flex-col gap-6 pt-2">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-card text-text-secondary shadow-neu-sm transition-all hover:shadow-neu-inner-sm hover:text-text-main"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold font-display text-text-main">
              Start New Bill Session
            </h2>
            <p className="text-xs sm:text-sm text-text-secondary">
              Set up restaurant details and select dining participants.
            </p>
          </div>
        </div>

        {/* Form Container */}
        <div className="rounded-3xl bg-card p-6 sm:p-8 shadow-neu-outer max-w-2xl mx-auto w-full">
          <form onSubmit={handleCreateSession} className="flex flex-col gap-6">

            {/* Step 1: Select or Create Group */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold text-text-main font-display flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  Select Group
                </label>
                {groups.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsCreatingNewGroup(!isCreatingNewGroup)}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    {isCreatingNewGroup ? 'Use Existing Group' : '+ Create New Group'}
                  </button>
                )}
              </div>

              {isCreatingNewGroup || groups.length === 0 ? (
                <div className="flex flex-col gap-2">
                  <input
                    type="text"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="e.g. Weekend Crew, Office Lunch"
                    className="rounded-2xl border-none bg-card p-4 shadow-neu-inner outline-none transition-all focus:shadow-neu-inner-sm text-sm"
                    required
                  />
                  <p className="text-[11px] text-text-secondary">
                    A new group will be created automatically with this name.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {groups.map((grp) => (
                    <button
                      type="button"
                      key={grp.id}
                      onClick={() => setSelectedGroupId(grp.id)}
                      className={`flex flex-col text-left p-4 rounded-2xl transition-all ${
                        selectedGroupId === grp.id
                          ? 'bg-card shadow-neu-inner border-2 border-primary/40'
                          : 'bg-card shadow-neu-sm hover:shadow-neu-inner-sm'
                      }`}
                    >
                      <span className="font-bold text-sm text-text-main">{grp.name}</span>
                      {grp.restaurant_name && (
                        <span className="text-xs text-text-secondary truncate mt-0.5">
                          📍 {grp.restaurant_name}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Step 2: Dining Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-text-secondary flex items-center gap-1.5">
                  <Utensils className="h-4 w-4 text-primary" />
                  Restaurant / Cafe Name
                </label>
                <input
                  type="text"
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  placeholder="e.g. Mainland China"
                  required
                  className="rounded-2xl border-none bg-card p-4 shadow-neu-inner outline-none transition-all focus:shadow-neu-inner-sm text-sm"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-text-secondary">
                  Table Number <span className="font-normal opacity-60">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  placeholder="e.g. Table 12 or Patio"
                  className="rounded-2xl border-none bg-card p-4 shadow-neu-inner outline-none transition-all focus:shadow-neu-inner-sm text-sm"
                />
              </div>
            </div>

            {/* Step 3: Who is Dining? (Mandatory Participants) */}
            {(isNewGroupMode || selectedGroupId) && (
              <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-neu-inner">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-text-main font-display flex items-center gap-1.5">
                    <span>
                      {isNewGroupMode
                        ? `Group Members (${pendingNewMembers.length})`
                        : `Attending Members (${selectedMemberIds.size}/${groupMembers.length})`}
                    </span>
                    <span className="text-danger">*</span>
                  </label>
                  {isNewGroupMode ? (
                    !pendingNewMembers.some((m) => m.isHost) && (
                      <button
                        type="button"
                        onClick={handleAddHostToPending}
                        className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        + Add Myself ({hostDisplayName})
                      </button>
                    )
                  ) : (
                    groupMembers.length > 0 && (
                      <button
                        type="button"
                        onClick={selectAllMembers}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Select All
                      </button>
                    )
                  )}
                </div>

                {isNewGroupMode ? (
                  pendingNewMembers.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-xl bg-warning/10 border border-warning/30 p-3 text-xs font-medium text-warning">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>Adding at least 1 member is mandatory before creating a bill. Add diners below.</span>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {pendingNewMembers.map((m) => (
                        <div
                          key={m.tempId}
                          className="flex items-center gap-2 rounded-xl bg-primary text-white px-3 py-1.5 text-xs font-semibold shadow-neu-sm"
                        >
                          <span>{m.name}</span>
                          {m.phone && <span className="opacity-80 text-[10px]">({m.phone})</span>}
                          <button
                            type="button"
                            onClick={() => handleRemovePendingMember(m.tempId)}
                            className="rounded-full hover:bg-white/20 p-0.5"
                            title="Remove member"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )
                ) : groupMembers.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-xl bg-warning/10 border border-warning/30 p-3 text-xs font-medium text-warning">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>No members in this group yet. Adding at least 1 member is mandatory before creating a bill.</span>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {groupMembers.map((m) => {
                        const isSelected = selectedMemberIds.has(m.id);
                        return (
                          <button
                            type="button"
                            key={m.id}
                            onClick={() => toggleMemberSelection(m.id)}
                            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                              isSelected
                                ? 'bg-primary text-white shadow-neu-sm'
                                : 'bg-card text-text-secondary shadow-neu-sm hover:text-text-main'
                            }`}
                          >
                            <div
                              className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                                isSelected ? 'border-white bg-white/20' : 'border-text-secondary/40'
                              }`}
                            >
                              {isSelected && <Check className="h-3 w-3 text-white" />}
                            </div>
                            {m.name}
                          </button>
                        );
                      })}
                    </div>
                    {selectedMemberIds.size === 0 && (
                      <div className="flex items-center gap-2 rounded-xl bg-warning/10 border border-warning/30 p-2.5 text-xs font-medium text-warning">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Select at least 1 member to participate in this bill.</span>
                      </div>
                    )}
                  </>
                )}

                {/* Quick Add Person */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mt-2 pt-2 border-t border-text-secondary/10">
                  <input
                    type="text"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleQuickAddMember();
                      }
                    }}
                    placeholder="+ Friend Name (Required to add)"
                    className="flex-1 rounded-xl border-none bg-card p-2 px-3 text-xs shadow-neu-inner outline-none"
                  />
                  <input
                    type="tel"
                    value={newMemberPhone}
                    onChange={(e) => setNewMemberPhone(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleQuickAddMember();
                      }
                    }}
                    placeholder="WhatsApp No. (Optional)"
                    className="flex-1 rounded-xl border-none bg-card p-2 px-3 text-xs shadow-neu-inner outline-none font-sans"
                  />
                  <button
                    type="button"
                    onClick={() => handleQuickAddMember()}
                    disabled={!newMemberName.trim()}
                    className="rounded-xl bg-card px-3 py-2 text-xs font-bold text-primary shadow-neu-sm hover:shadow-neu-inner-sm disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5 inline mr-1" />
                    Add
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-danger/10 p-3 text-center text-sm font-semibold text-danger">
                {error}
              </div>
            )}

            {/* Launch Button */}
            <button
              type="submit"
              disabled={submitting || activeMemberCount === 0}
              className="mt-2 flex items-center justify-center gap-2 rounded-2xl bg-primary py-4 text-base font-bold text-white shadow-neu-sm transition-all hover:bg-primary-hover hover:shadow-neu-inner-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Play className="h-5 w-5 fill-current" />
              {submitting
                ? 'Launching Bill Session...'
                : activeMemberCount === 0
                ? 'Add at least 1 member to Start'
                : 'Start Bill Splitting'}
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
}
