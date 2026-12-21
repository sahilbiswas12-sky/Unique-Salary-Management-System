import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, AlertCircle, CheckCircle2, Info } from 'lucide-react';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:items-end sm:justify-between pb-4 sm:pb-6 border-b border-slate-200 dark:border-slate-800">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 break-words">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl ${className}`}
    >
      {children}
    </div>
  );
}

export function HeroBanner({
  imageSrc,
  imageAlt,
  kicker,
  title,
  description,
  actions,
  meta,
}: {
  imageSrc: string;
  imageAlt: string;
  kicker: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[148px] sm:min-h-[176px] flex items-center group">
      <img
        src={imageSrc}
        alt={imageAlt}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-85 wb-hero-motion"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/86 to-slate-950/55 sm:via-slate-950/76 sm:to-slate-950/32" />
      <svg
        className="absolute inset-y-0 right-0 h-full w-1/2 opacity-[0.09] pointer-events-none hidden md:block"
        viewBox="0 0 400 200"
        preserveAspectRatio="xMaxYMid slice"
        aria-hidden="true"
      >
        <defs>
          <pattern id="wb-hero-grid" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 28 0 L 0 0 0 28" fill="none" stroke="currentColor" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="400" height="200" fill="url(#wb-hero-grid)" className="text-teal-200" />
        <circle cx="340" cy="100" r="78" fill="none" stroke="currentColor" strokeWidth="0.8" className="text-teal-300" />
        <circle cx="340" cy="100" r="118" fill="none" stroke="currentColor" strokeWidth="0.6" className="text-slate-300" />
      </svg>
      <div className="relative z-10 w-full px-4 py-5 sm:px-8 sm:py-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5 text-white">
        <div className="max-w-xl min-w-0">
          <div className="text-[11px] font-medium tracking-wide text-teal-300 break-words">{kicker}</div>
          <h1 className="mt-1 font-display text-[22px] sm:text-[28px] font-semibold tracking-tight leading-tight text-balance">
            {title}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-200 sm:text-slate-300 leading-relaxed">
            {description}
          </p>
          {meta && <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs text-slate-200/90 sm:text-slate-300">{meta}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto">{actions}</div>}
      </div>
    </div>
  );
}

export function Sparkline({
  data,
  color = '#0F766E',
  height = 30,
  width = 88,
}: {
  data: number[];
  color?: string;
  height?: number;
  width?: number;
}) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pad = 3;
  const points = data.map((v, idx) => {
    const x = pad + (idx / (data.length - 1)) * (width - pad * 2);
    const y = height - pad - ((v - min) / span) * (height - pad * 2);
    return { x, y };
  });
  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height} L ${points[0].x.toFixed(1)} ${height} Z`;
  const last = points[points.length - 1];
  const gradId = `spark-${color.replace('#', '')}-${data.length}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="wb-spark-draw"
      />
      <circle cx={last.x} cy={last.y} r="2.6" fill={color} />
    </svg>
  );
}

export function ProgressRing({
  percent,
  size = 52,
  stroke = 5,
  color = '#0F766E',
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
}) {
  const safePct = Math.min(100, Math.max(0, percent));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (safePct / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-slate-100 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <span
        className={`absolute font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200 ${
          size >= 96 ? 'text-xl' : size >= 64 ? 'text-xs' : 'text-[10px]'
        }`}
      >
        {Math.round(safePct)}%
      </span>
    </div>
  );
}

export function StatMetric({
  label,
  value,
  meta,
  tone = 'neutral',
  sparkline,
  onClick,
  index,
}: {
  label: string;
  value: string;
  meta?: string;
  tone?: 'neutral' | 'positive' | 'warning' | 'negative';
  sparkline?: number[];
  onClick?: () => void;
  index?: number;
}) {
  const valueTone =
    tone === 'positive'
      ? 'text-teal-700 dark:text-teal-400'
      : tone === 'warning'
        ? 'text-amber-700 dark:text-amber-400'
        : tone === 'negative'
          ? 'text-rose-700 dark:text-rose-400'
          : 'text-slate-900 dark:text-slate-50';

  const sparkColor =
    tone === 'positive'
      ? '#0F766E'
      : tone === 'warning'
        ? '#D97706'
        : tone === 'negative'
          ? '#DC2626'
          : '#475569';

  const interactive = Boolean(onClick);
  const staggerStyle = typeof index === 'number' ? ({ '--wb-i': index } as React.CSSProperties) : undefined;

  return (
    <div
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={interactive ? (e) => e.key === 'Enter' && onClick?.() : undefined}
      style={staggerStyle}
      className={`wb-stagger wb-card-hover bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-5 flex flex-col justify-between min-w-0 ${
        interactive ? 'cursor-pointer hover:border-teal-600/50 dark:hover:border-teal-500/50 hover:shadow-sm' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="min-w-0 flex-1">
          <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 leading-snug block">
            {label}
          </span>
          <div className={`mt-1.5 sm:mt-2 text-lg sm:text-2xl font-semibold tracking-tight tabular-nums font-mono leading-tight break-words ${valueTone}`}>
            {value}
          </div>
        </div>
        {sparkline && sparkline.length >= 2 && (
          <div className="pt-1 hidden sm:block">
            <Sparkline data={sparkline} color={sparkColor} />
          </div>
        )}
      </div>
      {meta && (
        <span className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 leading-snug line-clamp-2 sm:truncate">
          {meta}
        </span>
      )}
    </div>
  );
}

export function Button({
  children,
  onClick,
  type = 'button',
  variant = 'secondary',
  size = 'md',
  disabled = false,
  className = '',
  ariaLabel,
}: {
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  type?: 'button' | 'submit' | 'reset';
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B1120] disabled:opacity-50 disabled:pointer-events-none cursor-pointer';
  const sizes = size === 'sm' ? 'px-3 py-1.5 text-xs min-h-[34px]' : 'px-4 py-2 text-sm min-h-[40px]';
  const variants = {
    primary:
      'bg-teal-700 hover:bg-teal-800 text-white dark:bg-teal-600 dark:hover:bg-teal-500',
    secondary:
      'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    ghost:
      'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800',
    danger:
      'bg-rose-600 hover:bg-rose-700 text-white dark:bg-rose-600 dark:hover:bg-rose-500',
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`${base} ${sizes} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          {label}
        </label>
        {hint && (
          <span className="text-[11px] text-slate-400 dark:text-slate-500">{hint}</span>
        )}
      </div>
      {children}
      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClassName =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 dark:focus:border-teal-500 transition-colors min-h-[40px]';

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="wb-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 overflow-y-auto bg-slate-950/60 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`wb-modal-panel relative w-full ${maxWidth} max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2.5rem)] my-auto flex flex-col bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-50">{title}</h2>
            {description && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-4 sm:px-6 py-4 sm:py-5 overflow-y-auto flex-1 min-h-0 overscroll-contain">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
  danger = true,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export type IllustrationKind = 'payroll' | 'people' | 'finance' | 'docs' | 'assets' | 'compliance';

export function EmptyIllustration({ kind = 'payroll' }: { kind?: IllustrationKind }) {
  return (
    <svg
      width="84"
      height="64"
      viewBox="0 0 84 64"
      fill="none"
      className="mx-auto mb-3 text-slate-300 dark:text-slate-700"
      aria-hidden="true"
    >
      <rect x="6" y="10" width="72" height="44" rx="10" fill="currentColor" fillOpacity="0.25" />
      <rect x="6" y="10" width="72" height="44" rx="10" stroke="currentColor" strokeWidth="1.2" />
      {kind === 'people' && (
        <>
          <circle cx="42" cy="26" r="6" stroke="#0F766E" strokeWidth="1.8" />
          <path d="M30 43c1.5-5.5 6-8 12-8s10.5 2.5 12 8" stroke="#0F766E" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="23" cy="30" r="4" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="61" cy="30" r="4" stroke="currentColor" strokeWidth="1.4" />
        </>
      )}
      {kind === 'payroll' && (
        <>
          <rect x="20" y="34" width="8" height="10" rx="2" fill="currentColor" />
          <rect x="33" y="27" width="8" height="17" rx="2" fill="#0F766E" fillOpacity="0.55" />
          <rect x="46" y="21" width="8" height="23" rx="2" fill="#0F766E" />
          <path d="M58 22l6-4m0 0v6m0-6h-6" stroke="#0F766E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === 'finance' && (
        <>
          <path d="M18 40l12-10 11 6 15-14 10 5" stroke="#0F766E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="30" cy="30" r="2.5" fill="#0F766E" />
          <circle cx="56" cy="22" r="2.5" fill="#0F766E" />
        </>
      )}
      {kind === 'docs' && (
        <>
          <rect x="28" y="18" width="28" height="28" rx="4" stroke="#0F766E" strokeWidth="1.6" />
          <path d="M35 27h14M35 33h14M35 39h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {kind === 'assets' && (
        <>
          <rect x="23" y="20" width="38" height="22" rx="3" stroke="#0F766E" strokeWidth="1.6" />
          <path d="M17 44h50" stroke="#0F766E" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {kind === 'compliance' && (
        <>
          <path d="M42 18l14 5v10c0 8-6 13-14 16-8-3-14-8-14-16V23l14-5z" stroke="#0F766E" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M36 33l4 4 8-8" stroke="#0F766E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  illustration = 'payroll',
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  illustration?: IllustrationKind;
}) {
  return (
    <div className="py-8 px-4 sm:py-12 sm:px-6 text-center wb-view-enter">
      <EmptyIllustration kind={illustration} />
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="mt-4">
          <Button variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: { type: 'success' | 'error' | 'info'; message: string } | null;
  onDismiss: () => void;
}) {
  if (!toast || typeof document === 'undefined') return null;
  const Icon =
    toast.type === 'success'
      ? CheckCircle2
      : toast.type === 'error'
        ? AlertCircle
        : Info;
  const color =
    toast.type === 'success'
      ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200'
      : toast.type === 'error'
        ? 'border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200'
        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100';

  return createPortal(
    <div
      className={`wb-toast-enter fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-5 sm:right-5 z-[120] flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg sm:max-w-sm ${color}`}
      role="status"
      aria-live="polite"
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span className="text-xs font-medium flex-1">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="opacity-70 hover:opacity-100 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>,
    document.body
  );
}

export function StatusText({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  const label =
    normalized === 'on_leave'
      ? 'On leave'
      : normalized.charAt(0).toUpperCase() + normalized.slice(1);
  const color =
    normalized === 'paid' || normalized === 'active' || normalized === 'success' || normalized === 'closed'
      ? 'text-emerald-700 dark:text-emerald-400'
      : normalized === 'pending' || normalized === 'processing' || normalized === 'probation' || normalized === 'warning' || normalized === 'on_leave'
        ? 'text-amber-700 dark:text-amber-400'
        : normalized === 'blocked' || normalized === 'suspicious' || normalized === 'critical' || normalized === 'inactive'
          ? 'text-rose-700 dark:text-rose-400'
          : 'text-slate-600 dark:text-slate-400';

  return <span className={`text-xs font-medium whitespace-nowrap ${color}`}>{label}</span>;
}
