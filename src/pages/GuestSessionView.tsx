import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { springEase } from '../components/MotionPrimitives';
import Toast from '../components/Toast';
import { 
  formatCurrency, 
  UPI_APP_OPEN_URL,
  downloadQrImage
} from '../lib/utils';
import {
  Receipt,
  Users,
  AlertCircle,
  Download,
  Copy,
  Smartphone,
  QrCode
} from 'lucide-react';

interface SessionData {
  id: string;
  restaurant_name: string | null;
  table_number: string | null;
  status: string;
  subtotal: number;
  tax_total: number;
  service_charge: number;
  discount: number;
  grand_total: number;
  host_upi_id?: string | null;
  host_qr_url?: string | null;
  created_at: string;
  groups?: {
    name: string;
  };
}

interface Participant {
  id: string;
  group_member_id: string;
  status: string;
  group_members: {
    id: string;
    name: string;
    phone: string | null;
  };
}

interface ItemAllocation {
  id: string;
  item_id: string;
  participant_id: string;
  quantity: number;
  allocated_amount: number;
}

interface Item {
  id: string;
  name: string;
  ordered_quantity: number;
  unit_price: number;
  total_price: number;
}

export default function GuestSessionView() {
  const { sessionId } = useParams<{ sessionId: string }>();

  const [session, setSession] = useState<SessionData | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [allocations, setAllocations] = useState<ItemAllocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected diner
  const [selectedParticipantId, setSelectedParticipantId] = useState<string>('');
  const [hostUpi, setHostUpi] = useState<string>('host@upi');
  const [hostQrUrl, setHostQrUrl] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadGuestData = useCallback(async () => {
    if (!sessionId) return;
    try {
      setLoading(true);
      setError(null);

      // Super-fast parallel fetching directly from DB
      const [sessRes, partRes, itemsRes] = await Promise.all([
        supabase.from('sessions').select('*, groups(name)').eq('id', sessionId).single(),
        supabase.from('session_participants').select('*, group_members(id, name, phone)').eq('session_id', sessionId),
        supabase.from('items').select('*').eq('session_id', sessionId).order('created_at', { ascending: true })
      ]);

      if (sessRes.error) throw sessRes.error;
      const sData = sessRes.data;
      setSession(sData);
      if (sData.host_upi_id) {
        setHostUpi(sData.host_upi_id);
      }
      setHostQrUrl(sData.host_qr_url || null);

      if (partRes.error) throw partRes.error;
      const partList = partRes.data || [];
      setParticipants(partList);

      // Auto-select first participant if none selected
      if (partList.length > 0) {
        setSelectedParticipantId((prev) => prev || partList[0].id);
      }

      if (itemsRes.error) throw itemsRes.error;
      const itemsList = itemsRes.data || [];
      setItems(itemsList);

      // Allocations
      if (itemsList.length > 0) {
        const itemIds = itemsList.map((i) => i.id);
        const { data: allocData, error: allocErr } = await supabase
          .from('item_allocations')
          .select('*')
          .in('item_id', itemIds);

        if (!allocErr && allocData) {
          setAllocations(allocData);
        }
      } else {
        setAllocations([]);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to load bill session');
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    loadGuestData();
  }, [loadGuestData]);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3000);
  };

  const allocationsByItem = useMemo(() => {
    const map = new Map<string, ItemAllocation[]>();
    for (const alloc of allocations) {
      const list = map.get(alloc.item_id) || [];
      list.push(alloc);
      map.set(alloc.item_id, list);
    }
    return map;
  }, [allocations]);

  const totalSubtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + (item.total_price || 0), 0);
  }, [items]);

  const grandTotal = session?.grand_total ?? totalSubtotal;

  // Breakdown for each participant based on strict consumption
  const participantBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { 
        baseAmount: number; 
        totalOwed: number; 
        taxShare: number;
        serviceShare: number;
        discountShare: number;
        itemsList: { name: string; amount: number; portion: number; splitCount: number }[] 
      }
    >();

    for (const p of participants) {
      map.set(p.id, { baseAmount: 0, totalOwed: 0, taxShare: 0, serviceShare: 0, discountShare: 0, itemsList: [] });
    }

    for (const item of items) {
      const itemAllocs = allocationsByItem.get(item.id) || [];
      if (itemAllocs.length === 0) continue;

      const totalPortions = itemAllocs.reduce((sum, a) => sum + (a.quantity || 1), 0);
      if (totalPortions <= 0) continue;

      for (const alloc of itemAllocs) {
        const pPortion = alloc.quantity || 1;
        const splitAmount = Math.round((item.total_price * pPortion) / totalPortions);

        const cur = map.get(alloc.participant_id) || { baseAmount: 0, totalOwed: 0, taxShare: 0, serviceShare: 0, discountShare: 0, itemsList: [] };
        cur.baseAmount += splitAmount;
        cur.itemsList.push({ 
          name: item.name, 
          amount: splitAmount, 
          portion: pPortion,
          splitCount: itemAllocs.length 
        });
        map.set(alloc.participant_id, cur);
      }
    }

    // Ratio distribution of tax & fees
    const taxTotal = session?.tax_total || 0;
    const serviceCharge = session?.service_charge || 0;
    const discount = session?.discount || 0;

    for (const p of participants) {
      const cur = map.get(p.id) || { baseAmount: 0, totalOwed: 0, taxShare: 0, serviceShare: 0, discountShare: 0, itemsList: [] };
      if (totalSubtotal > 0 && cur.baseAmount > 0) {
        const ratio = cur.baseAmount / totalSubtotal;
        cur.taxShare = Math.round(taxTotal * ratio);
        cur.serviceShare = Math.round(serviceCharge * ratio);
        cur.discountShare = Math.round(discount * ratio);
        cur.totalOwed = Math.max(0, cur.baseAmount + cur.taxShare + cur.serviceShare - cur.discountShare);
      } else {
        cur.totalOwed = cur.baseAmount;
      }
      map.set(p.id, cur);
    }

    return map;
  }, [participants, items, allocationsByItem, totalSubtotal, session]);

  const selectedParticipant = participants.find((p) => p.id === selectedParticipantId);
  const selectedBreakdown = selectedParticipant ? participantBreakdown.get(selectedParticipant.id) : null;

  const handleSelectParticipant = (id: string) => {
    setSelectedParticipantId(id);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent shadow-neu-sm" />
          <span className="font-brand text-2xl font-bold text-primary">SplitBill</span>
          <p className="text-text-secondary text-xs">Loading live restaurant check...</p>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="flex flex-col items-center justify-center gap-4 rounded-3xl bg-card p-10 text-center shadow-neu-outer max-w-md">
          <AlertCircle className="h-12 w-12 text-danger" />
          <h2 className="text-2xl font-bold font-display text-text-main">Bill Not Found</h2>
          <p className="text-text-secondary text-xs">{error || 'This bill session could not be found or has ended.'}</p>
          <Link to="/" className="rounded-2xl bg-primary px-6 py-3 font-semibold text-white shadow-neu-sm text-sm">
            Go to SplitBill
          </Link>
        </div>
      </div>
    );
  }

  const owesPaise = selectedBreakdown?.totalOwed || 0;

  return (
    <div className="min-h-screen bg-background text-text-main font-sans selection:bg-primary selection:text-white pb-16">
      {/* Toast */}
      <Toast
        message={toastMessage}
        onClose={() => setToastMessage(null)}
        hasBottomNav={false}
        variant="success"
      />

      {/* Header Banner */}
      <header className="sticky top-0 z-40 glass-overlay shadow-neu-sm px-6 py-3.5 flex items-center justify-between rounded-b-3xl">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white font-brand text-xl font-bold shadow-neu-sm">
            SB
          </div>
          <div>
            <h1 className="font-brand text-2xl font-bold text-primary leading-tight">
              SplitBill
            </h1>
          </div>
        </div>

        <Link
          to="/"
          className="rounded-xl bg-card px-3.5 py-1.5 text-xs font-semibold text-text-secondary shadow-neu-sm hover:text-text-main"
        >
          Home
        </Link>
      </header>

      <main className="mx-auto max-w-2xl px-4 sm:px-6 pt-5 flex flex-col gap-5">

        {/* Bill Overview Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: springEase }}
          className="rounded-3xl bg-card p-5 sm:p-6 shadow-neu-outer flex flex-col gap-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-text-main">
                {session.restaurant_name || 'Restaurant Bill'}
              </h2>
              <p className="text-xs text-text-secondary flex items-center gap-1.5 mt-0.5">
                {session.table_number && <span>{session.table_number} • </span>}
                <span>Group: {session.groups?.name || 'Dining'}</span>
              </p>
            </div>

            <span
              className={`rounded-xl px-3 py-1 text-xs font-bold ${
                session.status === 'COMPLETED'
                  ? 'bg-success/20 text-success'
                  : 'bg-primary/20 text-primary'
              }`}
            >
              {session.status}
            </span>
          </div>

          <div className="flex items-baseline justify-between pt-3 border-t border-text-secondary/10">
            <span className="text-xs font-bold text-text-secondary">Total Table Bill:</span>
            <span className="text-2xl font-bold font-display text-primary">
              {formatCurrency(grandTotal)}
            </span>
          </div>
        </motion.div>

        {/* Diner Selector: "Who are you?" */}
        <div className="rounded-3xl bg-card p-5 shadow-neu-outer flex flex-col gap-2.5">
          <label className="text-sm font-bold text-text-main font-display flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Who are you at the table?
          </label>
          <p className="text-[11px] text-text-secondary">
            Select your name to view your individual share and pay instantly:
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {participants.map((p) => {
              const isSelected = p.id === selectedParticipantId;
              const isPaid = p.status === 'PAID';
              const pOwed = participantBreakdown.get(p.id)?.totalOwed || 0;

              return (
                <button
                  key={p.id}
                  onClick={() => handleSelectParticipant(p.id)}
                  className={`flex flex-col items-start p-3 rounded-2xl transition-all ${
                    isSelected
                      ? 'bg-card shadow-neu-inner border-2 border-primary/50'
                      : 'bg-card shadow-neu-sm hover:shadow-neu-inner-sm'
                  }`}
                >
                  <span className="font-bold text-xs sm:text-sm text-text-main truncate w-full text-left">
                    {p.group_members?.name || 'Diner'}
                  </span>
                  <span className="text-xs font-bold text-primary font-display mt-0.5">
                    {formatCurrency(pOwed)}
                  </span>
                  {isPaid && (
                    <span className="text-[10px] font-bold text-success mt-0.5">
                      Paid ✅
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Diner Share & UPI Payment Card */}
        {selectedParticipant && selectedBreakdown && (
          <motion.div
            key={selectedParticipant.id}
            initial={{ opacity: 0, y: 10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.28, ease: springEase }}
            className="rounded-3xl bg-card p-6 shadow-neu-outer flex flex-col gap-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] text-text-secondary uppercase tracking-wider font-bold">
                  Your Personal Share
                </span>
                <h3 className="text-xl font-bold font-display text-text-main">
                  {selectedParticipant.group_members?.name || 'Diner'}
                </h3>
              </div>

              <div className="text-right">
                <div className="text-3xl font-bold font-display text-primary">
                  {formatCurrency(owesPaise)}
                </div>
                {selectedParticipant.status === 'PAID' ? (
                  <span className="text-xs font-bold text-success">Status: Paid ✅</span>
                ) : (
                  <span className="text-xs font-semibold text-warning">Status: Pending</span>
                )}
              </div>
            </div>

            {/* Dishes Consumed */}
            <div className="flex flex-col gap-2 rounded-2xl bg-card p-4 shadow-neu-inner text-xs">
              <span className="font-bold text-text-main">Dishes you consumed:</span>
              {selectedBreakdown.itemsList.length === 0 ? (
                <span className="text-text-secondary italic">No specific dishes assigned.</span>
              ) : (
                <div className="flex flex-col gap-1.5 divide-y divide-text-secondary/10">
                  {selectedBreakdown.itemsList.map((dish, idx) => (
                    <div key={idx} className="flex justify-between pt-1 text-text-secondary">
                      <span>
                        {dish.name} {dish.portion > 1 ? `(${dish.portion} portions)` : (dish.splitCount > 1 ? `(1/${dish.splitCount} share)` : '')}
                      </span>
                      <span className="font-semibold text-text-main">{formatCurrency(dish.amount)}</span>
                    </div>
                  ))}
                  {selectedBreakdown.taxShare > 0 && (
                    <div className="flex justify-between pt-1 text-text-secondary">
                      <span>Proportional Tax (GST):</span>
                      <span className="font-semibold text-text-main">+{formatCurrency(selectedBreakdown.taxShare)}</span>
                    </div>
                  )}
                  {selectedBreakdown.serviceShare > 0 && (
                    <div className="flex justify-between pt-1 text-text-secondary">
                      <span>Service Charge / Tip:</span>
                      <span className="font-semibold text-text-main">+{formatCurrency(selectedBreakdown.serviceShare)}</span>
                    </div>
                  )}
                  {selectedBreakdown.discountShare > 0 && (
                    <div className="flex justify-between pt-1 text-success">
                      <span>Discount Share:</span>
                      <span className="font-semibold">-{formatCurrency(selectedBreakdown.discountShare)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Host UPI QR Code (Downloadable) and UPI App Launcher */}
            {selectedParticipant.status !== 'PAID' && (
              <div className="flex flex-col items-center gap-4 pt-1">
                {hostQrUrl ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-4 rounded-2xl bg-white shadow-neu-inner">
                      <img
                        src={hostQrUrl}
                        alt="Host UPI Payment QR"
                        className="h-48 w-48 object-contain"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadQrImage(hostQrUrl, `${hostUpi || 'host'}-upi-qr.png`)}
                      className="flex items-center gap-1.5 rounded-xl bg-card px-4 py-2 text-xs font-bold text-primary shadow-neu-sm hover:shadow-neu-inner-sm transition-all"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download QR Code
                    </button>
                  </div>
                ) : (
                  <div className="w-full rounded-2xl bg-card p-4 shadow-neu-inner text-center text-xs text-text-secondary flex flex-col items-center gap-1.5">
                    <QrCode className="h-7 w-7 text-primary opacity-60" />
                    <span className="font-semibold text-text-main">Pay using Host UPI ID below</span>
                  </div>
                )}

                <div className="flex items-center justify-between w-full rounded-2xl bg-card px-4 py-3 shadow-neu-inner text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] text-text-secondary uppercase font-bold block">Host UPI ID</span>
                    <span className="font-bold text-text-main truncate block">{hostUpi}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(hostUpi);
                      showToast('UPI ID copied!');
                    }}
                    className="flex items-center gap-1 rounded-xl bg-card px-3 py-1.5 text-xs font-bold text-primary shadow-neu-sm hover:shadow-neu-inner-sm shrink-0"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                </div>

                <p className="text-xs text-text-secondary text-center max-w-xs">
                  {hostQrUrl
                    ? `Download the QR code, open GPay, PhonePe, Paytm, or BHIM, and scan from gallery to pay ${formatCurrency(owesPaise)}.`
                    : `Copy the UPI ID and pay ${formatCurrency(owesPaise)} inside GPay, PhonePe, Paytm, or BHIM.`}
                </p>

                <div className="flex flex-col w-full gap-2.5">
                  <a
                    href={UPI_APP_OPEN_URL}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-primary py-4 text-base font-bold text-white shadow-neu-sm hover:bg-primary-hover transition-all"
                  >
                    <Smartphone className="h-5 w-5" />
                    Open UPI App
                  </a>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* Full Bill Breakdown */}
        <div className="rounded-3xl bg-card p-5 shadow-neu-outer flex flex-col gap-3">
          <h3 className="text-sm font-bold font-display text-text-main flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-primary" />
              Complete Table Items ({items.length})
            </span>
          </h3>

          <div className="flex flex-col gap-2 divide-y divide-text-secondary/10">
            {items.map((item) => (
              <div key={item.id} className="flex justify-between items-center pt-2 text-xs">
                <div>
                  <span className="font-bold text-text-main">{item.ordered_quantity}x {item.name}</span>
                  <span className="text-[11px] text-text-secondary block">
                    {formatCurrency(item.unit_price)} each
                  </span>
                </div>
                <span className="font-bold text-primary font-display">
                  {formatCurrency(item.total_price)}
                </span>
              </div>
            ))}
          </div>
        </div>

      </main>
    </div>
  );
}
