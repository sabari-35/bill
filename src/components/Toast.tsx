import { CheckCircle2, X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onClose: () => void;
  hasBottomNav?: boolean;
  variant?: 'primary' | 'success';
}

export default function Toast({
  message,
  onClose,
  hasBottomNav = true,
  variant = 'primary',
}: ToastProps) {
  if (!message) return null;

  const positionClass = hasBottomNav
    ? 'bottom-20 right-4 sm:bottom-5 sm:right-5'
    : 'bottom-4 right-4 sm:bottom-5 sm:right-5';

  const accentBorder = variant === 'success' ? 'border-success/30' : 'border-primary/25';
  const iconColor = variant === 'success' ? 'text-success' : 'text-primary';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed ${positionClass} z-[60] flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-xs font-semibold text-text-main shadow-neu-outer border ${accentBorder} max-w-[260px] sm:max-w-xs animate-in fade-in slide-in-from-bottom-2`}
    >
      <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${iconColor}`} />
      <span className="leading-snug break-words flex-1">{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-text-secondary hover:bg-text-secondary/10 hover:text-text-main transition-colors"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
