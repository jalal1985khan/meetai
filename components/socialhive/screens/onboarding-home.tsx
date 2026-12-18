'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  Check,
  ChevronDown,
  Clock,
  Mail,
  Phone,
  Plus,
  Sparkles,
} from 'lucide-react';
import { BottomNav, Card, MobileHeader, Pill, PrimaryButton, useTokens } from '../primitives';
import { ThemeMode } from '../theme';

interface ScreenProps {
  theme: ThemeMode;
  onNavigate: (id: string) => void;
}

export function SignInScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col justify-between px-6 py-10">
      <div className="mt-8 space-y-4">
        <div
          className="inline-flex h-12 w-12 items-center justify-center rounded-2xl text-white"
          style={{ background: t.ctaGradient }}
        >
          <Sparkles className="h-6 w-6" />
        </div>
        <h1 className="text-[28px] font-bold leading-[34px] tracking-tight" style={{ color: t.textPrimary }}>
          SocialHive
        </h1>
        <p className="text-[16px]" style={{ color: t.textSecondary }}>
          Plan, post and grow across every channel from one calm workspace.
        </p>
      </div>

      <div className="space-y-3">
        <PrimaryButton theme={theme} label="Continue with Google" onClick={() => onNavigate('home-dark')} />
        {['Continue with Apple', 'Continue with Phone', 'Continue with Email'].map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => onNavigate(label.includes('Phone') ? 'verify-phone' : 'connect-first')}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-[14px] font-semibold transition active:scale-[0.98]"
            style={{
              backgroundColor: t.bgSecondary,
              color: t.textPrimary,
              border: `1px solid ${t.borderSubtle}`,
            }}
          >
            {label.includes('Phone') && <Phone className="h-4 w-4" />}
            {label.includes('Email') && <Mail className="h-4 w-4" />}
            {label}
          </button>
        ))}
        <p className="pt-2 text-center text-[11px]" style={{ color: t.textMuted }}>
          By continuing you agree to our Terms & Privacy Policy.
        </p>
      </div>
    </div>
  );
}

export function VerifyPhoneScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const [digits] = useState(['4', '8', '2', '9', '', '']);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Verify your phone" onBack={() => onNavigate('sign-in')} />
      <div className="flex-1 space-y-6 p-5">
        <div>
          <p className="text-[14px]" style={{ color: t.textSecondary }}>
            Enter the 6-digit code sent to <strong style={{ color: t.textPrimary }}>+91 98•••• 4210</strong>
          </p>
        </div>
        <div className="grid grid-cols-6 gap-2">
          {digits.map((d, i) => (
            <div
              key={i}
              className="flex h-12 items-center justify-center rounded-xl text-[18px] font-bold"
              style={{
                backgroundColor: t.bgSecondary,
                color: t.textPrimary,
                border: `1px solid ${d ? t.accentPrimary : t.borderSubtle}`,
              }}
            >
              {d || '•'}
            </div>
          ))}
        </div>
        <PrimaryButton theme={theme} label="Verify & Continue" onClick={() => onNavigate('connect-first')} />
        <div className="flex items-center justify-between text-[13px]" style={{ color: t.accentPrimaryText }}>
          <button type="button">Resend code (0:24)</button>
          <button type="button">Use voice call</button>
        </div>
      </div>
    </div>
  );
}

export function ConnectFirstAccountScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const channels = [
    { name: 'LinkedIn', desc: 'Company pages & personal profile', badge: 'Recommended' },
    { name: 'Instagram', desc: 'Business & Creator accounts', badge: 'Auto-DM ready' },
    { name: 'Facebook', desc: 'Pages & Meta Business Suite', badge: '' },
  ];
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader
        theme={theme}
        title="Connect your first account"
        subtitle="Step 2 of 3"
        onBack={() => onNavigate('verify-phone')}
        right={
          <button type="button" onClick={() => onNavigate('welcome-empty')} className="text-[13px] font-semibold" style={{ color: t.textMuted }}>
            Skip
          </button>
        }
      />
      <div className="flex-1 space-y-3 p-5">
        {channels.map((ch) => (
          <Card key={ch.name} theme={theme} className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-semibold" style={{ color: t.textPrimary }}>
                  {ch.name}
                </span>
                {ch.badge && <Pill theme={theme} label={ch.badge} tone="info" />}
              </div>
              <p className="mt-0.5 text-[12px]" style={{ color: t.textSecondary }}>
                {ch.desc}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('home-dark')}
              className="rounded-xl px-3.5 py-2 text-[12px] font-semibold text-white"
              style={{ background: t.ctaGradient }}
            >
              Connect
            </button>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function WelcomeEmptyScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const checklist = [
    { label: 'Create your workspace', done: true },
    { label: 'Connect a social channel', done: false },
    { label: 'Schedule your first post', done: false },
    { label: 'Enable push notifications', done: false },
  ];
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Welcome, Jalal" right={<Bell className="h-5 w-5" style={{ color: t.textSecondary }} />} />
      <div className="flex-1 space-y-5 p-5">
        <Card theme={theme} elevated className="text-center py-7">
          <h2 className="text-[20px] font-bold" style={{ color: t.textPrimary }}>
            Your week is empty
          </h2>
          <p className="mt-1 text-[13px]" style={{ color: t.textSecondary }}>
            Draft or schedule your first post to kick off your content calendar.
          </p>
          <div className="mt-4">
            <PrimaryButton theme={theme} label="Create first post" icon={<Plus className="h-4 w-4" />} onClick={() => onNavigate('new-post')} />
          </div>
        </Card>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>
              Get set up
            </span>
            <span className="text-[12px] font-semibold" style={{ color: t.accentPrimaryText }}>
              1 of 4
            </span>
          </div>
          {checklist.map((item) => (
            <Card key={item.label} theme={theme} className="flex items-center gap-3 py-3">
              <div
                className="flex h-6 w-6 items-center justify-center rounded-full"
                style={{
                  backgroundColor: item.done ? t.statusSuccess : t.bgSecondary,
                  color: item.done ? '#FFFFFF' : t.textMuted,
                }}
              >
                <Check className="h-3.5 w-3.5" />
              </div>
              <span
                className={`text-[14px] font-medium ${item.done ? 'line-through opacity-60' : ''}`}
                style={{ color: t.textPrimary }}
              >
                {item.label}
              </span>
            </Card>
          ))}
        </div>
      </div>
      <BottomNav theme={theme} activeTab="home-dark" onNavigate={onNavigate} />
    </div>
  );
}

export function HomeDarkScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const [range, setRange] = useState<'7D' | '30D' | '90D'>('7D');
  return (
    <div className="flex min-h-[740px] flex-col">
      <div className="flex-1 space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[22px] font-bold leading-tight" style={{ color: t.textPrimary }}>
              Good <span className="font-serif italic font-normal">morning</span>, Jalal
            </p>
            <button type="button" className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-medium" style={{ color: t.textSecondary }}>
              SocialHive Studio <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('notif-inbox')}
            className="relative flex h-10 w-10 items-center justify-center rounded-full"
            style={{ backgroundColor: t.bgSecondary, color: t.textPrimary }}
          >
            <Bell className="h-5 w-5" />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full" style={{ backgroundColor: t.accentSecondary }} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('connected-accounts')}
          className="flex w-full items-center justify-between rounded-2xl p-3.5 text-left"
          style={{
            backgroundColor: theme === 'dark' ? 'rgba(242,101,101,0.12)' : 'rgba(220,38,38,0.08)',
            border: `1px solid ${t.statusDanger}`,
          }}
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" style={{ color: t.statusDanger }} />
            <span className="text-[12px] font-medium" style={{ color: t.textPrimary }}>
              2 failed posts · 1 channel needs reconnect
            </span>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0" style={{ color: t.statusDanger }} />
        </button>

        <Card theme={theme}>
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>
                Performance
              </span>
              <p className="text-[20px] font-bold" style={{ color: t.textPrimary }}>
                48.2K <span className="text-[12px] font-semibold" style={{ color: t.statusSuccess }}>+12%</span>
              </p>
            </div>
            <div className="flex gap-1 rounded-full p-1" style={{ backgroundColor: t.bgSecondary }}>
              {(['7D', '30D', '90D'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: range === r ? t.accentPrimary : 'transparent',
                    color: range === r ? '#FFFFFF' : t.textSecondary,
                  }}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4 flex h-20 items-end gap-2">
            {[42, 58, 49, 76, 68, 92, 84].map((h, i) => (
              <div key={i} className="flex-1 rounded-t-md" style={{ height: `${h}%`, background: t.ctaGradient, opacity: 0.75 + i * 0.03 }} />
            ))}
          </div>
        </Card>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>
              Next up
            </span>
            <button type="button" onClick={() => onNavigate('calendar')} className="text-[12px] font-semibold" style={{ color: t.accentPrimaryText }}>
              View calendar
            </button>
          </div>
          <Card theme={theme} className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold" style={{ color: t.textPrimary }}>
                Product launch teaser — Carousel
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[12px]" style={{ color: t.textSecondary }}>
                <Clock className="h-3.5 w-3.5" /> Today, 4:30 PM · Instagram & LinkedIn
              </p>
            </div>
            <Pill theme={theme} label="Scheduled" tone="info" />
          </Card>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Card theme={theme}>
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>
              Workspace
            </span>
            <p className="mt-1 text-[22px] font-bold" style={{ color: t.textPrimary }}>
              4
            </p>
            <p className="text-[12px]" style={{ color: t.textSecondary }}>
              To approve
            </p>
          </Card>
          <Card theme={theme}>
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>
              AI Credits
            </span>
            <p className="mt-1 text-[22px] font-bold" style={{ color: t.textPrimary }}>
              1,879
            </p>
            <p className="text-[12px]" style={{ color: t.textSecondary }}>
              of 3,000 left
            </p>
          </Card>
        </div>
      </div>
      <BottomNav theme={theme} activeTab="home-dark" onNavigate={onNavigate} />
    </div>
  );
}

export function HomeLightScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const kpis = [
    { label: 'Total Reach', value: '124.8K', delta: '+18%' },
    { label: 'Engagement', value: '6.4%', delta: '+2.1%' },
    { label: 'Scheduled', value: '18', delta: 'This week' },
    { label: 'Inbox Replies', value: '12', delta: '4 urgent' },
  ];
  return (
    <div className="flex min-h-[740px] flex-col">
      <div className="flex-1 space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[22px] font-bold" style={{ color: t.textPrimary }}>
              Good morning, Maya
            </p>
            <p className="text-[12px]" style={{ color: t.textSecondary }}>
              Acme Studio
            </p>
          </div>
          <Pill theme={theme} label="● All channels live" tone="success" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          {kpis.map((k) => (
            <Card key={k.label} theme={theme}>
              <p className="text-[12px] font-medium" style={{ color: t.textSecondary }}>
                {k.label}
              </p>
              <p className="mt-1 text-[22px] font-bold" style={{ color: t.textPrimary }}>
                {k.value}
              </p>
              <p className="text-[11px] font-semibold" style={{ color: t.statusSuccess }}>
                {k.delta}
              </p>
            </Card>
          ))}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <PrimaryButton theme={theme} label="New Post" icon={<Plus className="h-4 w-4" />} fullWidth={false} onClick={() => onNavigate('new-post')} />
          <Pill theme={theme} label="Review Queue (4)" onClick={() => onNavigate('approvals')} />
          <Pill theme={theme} label="AI Drafts" onClick={() => onNavigate('comments-inbox')} />
        </div>

        <div className="space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>
            Today&apos;s Queue
          </span>
          <Card theme={theme}>
            <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>
              Behind the scenes: Q4 Design Sprint
            </p>
            <p className="mt-1 text-[12px]" style={{ color: t.textSecondary }}>
              2:00 PM · LinkedIn & X
            </p>
          </Card>
        </div>
      </div>
      <BottomNav theme={theme} activeTab="home-light" onNavigate={onNavigate} variant="light" />
    </div>
  );
}

export function HomeV3Screen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <div className="flex-1 space-y-4 p-5">
        <div>
          <p className="text-[22px] font-bold" style={{ color: t.textPrimary }}>
            Good morning, Jalal
          </p>
          <p className="text-[12px]" style={{ color: t.textSecondary }}>
            Workspace · Business Plan
          </p>
        </div>
        <Card theme={theme} elevated>
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>
            Total Impressions (7d)
          </span>
          <p className="mt-1 text-[28px] font-bold" style={{ color: t.textPrimary }}>
            64,920
          </p>
          <p className="text-[12px] font-semibold" style={{ color: t.statusSuccess }}>
            +24.6% vs previous 7 days
          </p>
        </Card>
        <Card theme={theme}>
          <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>
            Next Up: Weekly Founder Note
          </p>
          <p className="mt-0.5 text-[12px]" style={{ color: t.textSecondary }}>
            Tomorrow, 9:00 AM · LinkedIn
          </p>
        </Card>
        <div className="rounded-2xl p-4 text-white" style={{ background: t.ctaGradient }}>
          <p className="text-[14px] font-bold">40% off yearly Business plans</p>
          <p className="mt-0.5 text-[12px] opacity-90">Unlock unlimited team approvals & 5,000 AI credits.</p>
          <button
            type="button"
            onClick={() => onNavigate('plan-credits')}
            className="mt-3 rounded-lg bg-white/20 px-3 py-1.5 text-[12px] font-semibold"
          >
            Upgrade now
          </button>
        </div>
      </div>
      <BottomNav theme={theme} activeTab="home-dark" onNavigate={onNavigate} />
    </div>
  );
}
