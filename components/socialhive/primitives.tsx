'use client';

import React from 'react';
import {
  Home,
  Calendar,
  Plus,
  CheckCircle2,
  User,
  BarChart3,
  Inbox,
  ChevronLeft,
  AlertTriangle,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { SOCIALHIVE_TOKENS, ThemeMode } from './theme';

export function useTokens(theme: ThemeMode) {
  return SOCIALHIVE_TOKENS[theme];
}

export function MobileHeader({
  theme,
  title,
  subtitle,
  onBack,
  right,
}: {
  theme: ThemeMode;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
}) {
  const t = useTokens(theme);
  return (
    <header
      className="sticky top-0 z-20 flex items-center justify-between px-5 py-3.5 backdrop-blur-md"
      style={{
        backgroundColor: theme === 'dark' ? 'rgba(20, 18, 27, 0.85)' : 'rgba(255, 255, 255, 0.88)',
        borderBottom: `1px solid ${t.borderSubtle}`,
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="flex h-9 w-9 items-center justify-center rounded-full transition active:scale-95"
            style={{ backgroundColor: t.bgSecondary, color: t.textPrimary }}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-bold leading-[22px]" style={{ color: t.textPrimary }}>
            {title}
          </h1>
          {subtitle && (
            <p className="truncate text-[12px]" style={{ color: t.textMuted }}>
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
    </header>
  );
}

export function Card({
  theme,
  children,
  className = '',
  elevated = false,
}: {
  theme: ThemeMode;
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
}) {
  const t = useTokens(theme);
  return (
    <div
      className={`rounded-2xl p-4 ${className}`}
      style={{
        backgroundColor: elevated ? t.bgElevated : t.bgCard,
        border: `1px solid ${t.borderSubtle}`,
      }}
    >
      {children}
    </div>
  );
}

export function Pill({
  theme,
  label,
  active = false,
  onClick,
  tone,
}: {
  theme: ThemeMode;
  label: string;
  active?: boolean;
  onClick?: () => void;
  tone?: 'success' | 'danger' | 'info' | 'warning';
}) {
  const t = useTokens(theme);
  let bg: string = active ? t.accentPrimary : t.bgSecondary;
  let color: string = active ? '#FFFFFF' : t.textSecondary;

  if (tone === 'success') {
    bg = theme === 'dark' ? 'rgba(60, 203, 142, 0.15)' : 'rgba(16, 185, 129, 0.14)';
    color = t.statusSuccess;
  } else if (tone === 'danger') {
    bg = theme === 'dark' ? 'rgba(242, 101, 101, 0.16)' : 'rgba(220, 38, 38, 0.12)';
    color = t.statusDanger;
  } else if (tone === 'info') {
    bg = theme === 'dark' ? 'rgba(56, 189, 248, 0.15)' : 'rgba(2, 132, 199, 0.12)';
    color = t.statusInfo;
  } else if (tone === 'warning') {
    bg = theme === 'dark' ? 'rgba(255, 185, 100, 0.16)' : 'rgba(217, 119, 6, 0.12)';
    color = theme === 'dark' ? '#FFB964' : '#D97706';
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center rounded-full px-3 py-1.5 text-[12px] font-semibold transition active:scale-95"
      style={{ backgroundColor: bg, color }}
    >
      {label}
    </button>
  );
}

export function PrimaryButton({
  theme,
  label,
  onClick,
  icon,
  fullWidth = true,
}: {
  theme: ThemeMode;
  label: string;
  onClick?: () => void;
  icon?: React.ReactNode;
  fullWidth?: boolean;
}) {
  const t = useTokens(theme);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-[14px] font-semibold text-white transition active:scale-[0.97] ${
        fullWidth ? 'w-full' : ''
      }`}
      style={{ background: t.ctaGradient }}
    >
      {icon}
      {label}
    </button>
  );
}

export function ToggleSwitch({
  theme,
  checked,
  onChange,
  label,
}: {
  theme: ThemeMode;
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  const t = useTokens(theme);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
      style={{ backgroundColor: checked ? t.accentPrimary : t.bgElevated }}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function BottomNav({
  theme,
  activeTab,
  onNavigate,
  variant = 'dark',
}: {
  theme: ThemeMode;
  activeTab: string;
  onNavigate: (screenId: string) => void;
  variant?: 'dark' | 'light';
}) {
  const t = useTokens(theme);
  const items =
    variant === 'light'
      ? [
          { id: 'home-light', label: 'Home', icon: Home },
          { id: 'calendar', label: 'Calendar', icon: Calendar },
          { id: 'analytics', label: 'Analytics', icon: BarChart3 },
          { id: 'comments-inbox', label: 'Inbox', icon: Inbox },
        ]
      : [
          { id: 'home-dark', label: 'Home', icon: Home },
          { id: 'calendar', label: 'Calendar', icon: Calendar },
          { id: 'new-post', label: 'Create', icon: Plus, isFab: true },
          { id: 'approvals', label: 'Approvals', icon: CheckCircle2 },
          { id: 'profile', label: 'Profile', icon: User },
        ];

  return (
    <nav
      className="sticky bottom-0 z-20 flex items-center justify-around px-2 py-2 backdrop-blur-md"
      style={{
        backgroundColor: theme === 'dark' ? 'rgba(15, 13, 21, 0.92)' : 'rgba(255, 255, 255, 0.94)',
        borderTop: `1px solid ${t.borderSubtle}`,
      }}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        if ('isFab' in item && item.isFab) {
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-label="Create new post"
              className="flex h-11 w-11 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95"
              style={{ background: t.ctaGradient }}
            >
              <Icon className="h-5 w-5" />
            </button>
          );
        }
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className="flex min-w-[56px] flex-col items-center gap-0.5 py-1 text-[11px] font-medium transition"
            style={{ color: isActive ? t.accentPrimary : t.textMuted }}
          >
            <Icon className="h-5 w-5" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function SkeletonState({ theme }: { theme: ThemeMode }) {
  const t = useTokens(theme);
  return (
    <div className="space-y-3 p-5 animate-pulse">
      <div className="h-8 w-2/3 rounded-xl" style={{ backgroundColor: t.bgSecondary }} />
      <div className="h-28 w-full rounded-2xl" style={{ backgroundColor: t.bgSecondary }} />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-24 rounded-2xl" style={{ backgroundColor: t.bgSecondary }} />
        <div className="h-24 rounded-2xl" style={{ backgroundColor: t.bgSecondary }} />
      </div>
      <div className="h-36 w-full rounded-2xl" style={{ backgroundColor: t.bgSecondary }} />
    </div>
  );
}

export function EmptyState({
  theme,
  title = 'Nothing here yet',
  description = 'Get started by creating your first item.',
  ctaLabel = 'Create post',
  onAction,
}: {
  theme: ThemeMode;
  title?: string;
  description?: string;
  ctaLabel?: string;
  onAction?: () => void;
}) {
  const t = useTokens(theme);
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div
        className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
        style={{ backgroundColor: t.bgSecondary, color: t.accentPrimary }}
      >
        <Sparkles className="h-7 w-7" />
      </div>
      <h2 className="text-[18px] font-bold" style={{ color: t.textPrimary }}>
        {title}
      </h2>
      <p className="mt-1.5 max-w-[260px] text-[13px] leading-relaxed" style={{ color: t.textSecondary }}>
        {description}
      </p>
      {onAction && (
        <div className="mt-5 w-full max-w-[200px]">
          <PrimaryButton theme={theme} label={ctaLabel} onClick={onAction} />
        </div>
      )}
    </div>
  );
}

export function ErrorState({
  theme,
  onRetry,
}: {
  theme: ThemeMode;
  onRetry?: () => void;
}) {
  const t = useTokens(theme);
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div
        className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
        style={{
          backgroundColor: theme === 'dark' ? 'rgba(242,101,101,0.15)' : 'rgba(220,38,38,0.1)',
          color: t.statusDanger,
        }}
      >
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h2 className="text-[18px] font-bold" style={{ color: t.textPrimary }}>
        Couldn&apos;t load data
      </h2>
      <p className="mt-1.5 max-w-[260px] text-[13px]" style={{ color: t.textSecondary }}>
        Check your connection and try again.
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[13px] font-semibold"
          style={{ backgroundColor: t.bgSecondary, color: t.textPrimary }}
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      )}
    </div>
  );
}
