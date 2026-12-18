'use client';

import React, { useState } from 'react';
import { BellOff, BellRing, ChevronRight, CreditCard, LogOut, ShieldCheck } from 'lucide-react';
import { BottomNav, Card, MobileHeader, Pill, PrimaryButton, ToggleSwitch, useTokens } from '../primitives';
import { ThemeMode } from '../theme';

interface ScreenProps {
  theme: ThemeMode;
  onNavigate: (id: string) => void;
}

export function NotificationInboxScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader
        theme={theme}
        title="Notifications"
        onBack={() => onNavigate('home-dark')}
        right={
          <button type="button" onClick={() => onNavigate('notif-on')} className="text-[12px] font-semibold" style={{ color: t.accentPrimaryText }}>
            Settings
          </button>
        }
      />
      <div className="flex-1 space-y-3 p-5">
        <div className="flex gap-2 overflow-x-auto">
          {['All', 'Posts', 'Billing', 'Alerts'].map((f, i) => (
            <Pill key={f} theme={theme} label={f} active={i === 0} />
          ))}
        </div>
        <span className="block text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>Today</span>
        <Card theme={theme}>
          <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>Post published to LinkedIn</p>
          <p className="mt-0.5 text-[12px]" style={{ color: t.textSecondary }}>2 hours ago · 1,240 impressions</p>
        </Card>
        <Card theme={theme}>
          <p className="text-[14px] font-semibold" style={{ color: t.statusDanger }}>Instagram token expiring soon</p>
          <p className="mt-0.5 text-[12px]" style={{ color: t.textSecondary }}>Reconnect to avoid missed schedules</p>
        </Card>
      </div>
    </div>
  );
}

export function NotificationsOffScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Notification settings" onBack={() => onNavigate('notif-inbox')} />
      <div className="flex-1 space-y-4 p-5">
        <Card theme={theme} elevated className="space-y-3">
          <div className="flex items-center gap-2.5">
            <BellOff className="h-5 w-5" style={{ color: t.accentSecondary }} />
            <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>Notifications are off for SocialHive</p>
          </div>
          <PrimaryButton theme={theme} label="Turn on notifications" onClick={() => onNavigate('notif-on')} />
        </Card>
        {['Post approvals', 'Failed posts', 'Comments & DMs', 'Weekly digest'].map((item) => (
          <Card key={item} theme={theme} className="flex items-center justify-between opacity-60">
            <span className="text-[14px]" style={{ color: t.textPrimary }}>{item}</span>
            <ToggleSwitch theme={theme} checked={false} onChange={() => onNavigate('notif-on')} label={item} />
          </Card>
        ))}
      </div>
    </div>
  );
}

export function NotificationsOnScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const [on, setOn] = useState(true);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Notification settings" onBack={() => onNavigate('notif-inbox')} />
      <div className="flex-1 space-y-4 p-5">
        <Card theme={theme} className="flex items-center gap-3">
          <BellRing className="h-5 w-5" style={{ color: t.statusSuccess }} />
          <div>
            <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>Notifications are on</p>
            <p className="text-[12px]" style={{ color: t.textSecondary }}>6 of 8 types on this phone</p>
          </div>
        </Card>
        <span className="block text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>Essentials</span>
        {['Failed posts & reconnects', 'Team approvals'].map((item) => (
          <Card key={item} theme={theme} className="flex items-center justify-between">
            <span className="text-[14px]" style={{ color: t.textPrimary }}>{item}</span>
            <ToggleSwitch theme={theme} checked={on} onChange={() => setOn(!on)} label={item} />
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ProfileScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Profile" />
      <div className="flex-1 space-y-4 p-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 items-center justify-center rounded-full text-[18px] font-bold text-white" style={{ background: t.ctaGradient }}>
            JK
          </div>
          <div>
            <p className="text-[17px] font-bold" style={{ color: t.textPrimary }}>jalal1985khan</p>
            <p className="text-[12px]" style={{ color: t.textSecondary }}>Business Plan · 1,879 AI credits</p>
          </div>
        </div>

        <Card theme={theme} className="space-y-3">
          {[
            { label: 'Connected accounts', target: 'connected-accounts' },
            { label: 'Plan & credits', target: 'plan-credits' },
            { label: 'Notification settings', target: 'notif-on' },
          ].map((row) => (
            <button
              key={row.label}
              type="button"
              onClick={() => onNavigate(row.target)}
              className="flex w-full items-center justify-between py-1 text-left"
            >
              <span className="text-[14px] font-medium" style={{ color: t.textPrimary }}>{row.label}</span>
              <ChevronRight className="h-4 w-4" style={{ color: t.textMuted }} />
            </button>
          ))}
        </Card>

        <button
          type="button"
          onClick={() => onNavigate('sign-in')}
          className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[14px] font-semibold"
          style={{ backgroundColor: t.bgSecondary, color: t.statusDanger }}
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
      <BottomNav theme={theme} activeTab="profile" onNavigate={onNavigate} />
    </div>
  );
}

export function ConnectedAccountsScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader
        theme={theme}
        title="Connected accounts"
        subtitle="7 connected · 3 need attention"
        onBack={() => onNavigate('profile')}
        right={
          <button type="button" onClick={() => onNavigate('add-account')} className="text-[13px] font-semibold" style={{ color: t.accentPrimaryText }}>
            + Add
          </button>
        }
      />
      <div className="flex-1 space-y-3 p-5">
        <Card theme={theme} className="flex items-center justify-between">
          <div>
            <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>@socialhive.studio</p>
            <p className="text-[12px]" style={{ color: t.statusDanger }}>Instagram · Needs reconnect</p>
          </div>
          <Pill theme={theme} label="Reconnect" tone="danger" />
        </Card>
        <Card theme={theme} className="flex items-center justify-between">
          <div>
            <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>SocialHive Studio</p>
            <p className="text-[12px]" style={{ color: t.statusSuccess }}>LinkedIn · Connected</p>
          </div>
          <ShieldCheck className="h-5 w-5" style={{ color: t.statusSuccess }} />
        </Card>
      </div>
    </div>
  );
}

export function AddAccountScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const platforms = ['Instagram', 'LinkedIn', 'Facebook', 'TikTok', 'YouTube', 'Threads', 'Pinterest', 'X / Twitter', 'Google Business'];
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Add account" onBack={() => onNavigate('connected-accounts')} />
      <div className="flex-1 grid grid-cols-2 gap-3 p-5 content-start">
        {platforms.map((p) => (
          <Card key={p} theme={theme} className="flex flex-col justify-between gap-2">
            <span className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>{p}</span>
            <button type="button" className="text-left text-[12px] font-semibold" style={{ color: t.accentPrimaryText }}>
              Connect →
            </button>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PlanCreditsScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const [yearly, setYearly] = useState(true);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Plan & credits" onBack={() => onNavigate('profile')} />
      <div className="flex-1 space-y-4 p-5">
        <Card theme={theme} elevated>
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-bold" style={{ color: t.textPrimary }}>Business Plan</span>
            <Pill theme={theme} label="63% credits left" tone="info" />
          </div>
          <p className="mt-1 text-[12px]" style={{ color: t.textSecondary }}>1,879 / 3,000 AI credits</p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: t.bgSecondary }}>
            <div className="h-full w-[63%] rounded-full" style={{ background: t.ctaGradient }} />
          </div>
        </Card>

        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold" style={{ color: t.textPrimary }}>Yearly billing (Save 20%)</span>
          <ToggleSwitch theme={theme} checked={yearly} onChange={() => setYearly(!yearly)} label="Yearly billing" />
        </div>

        <Card theme={theme} className="flex items-center justify-between">
          <div>
            <p className="text-[15px] font-bold" style={{ color: t.textPrimary }}>Starter</p>
            <p className="text-[12px]" style={{ color: t.textSecondary }}>₹499 / month</p>
          </div>
          <Pill theme={theme} label="Select" />
        </Card>

        <PrimaryButton theme={theme} label="Buy extra AI credits" icon={<CreditCard className="h-4 w-4" />} onClick={() => onNavigate('buy-credits')} />
      </div>
    </div>
  );
}

export function BuyCreditsScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const [selected, setSelected] = useState('1,500');
  const packs = [
    { amount: '500', price: '₹299', tag: '' },
    { amount: '1,500', price: '₹799', tag: 'Popular' },
    { amount: '5,000', price: '₹2,199', tag: 'Best value' },
  ];
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Buy credits" onBack={() => onNavigate('plan-credits')} />
      <div className="flex-1 space-y-3 p-5">
        {packs.map((p) => (
          <button
            key={p.amount}
            type="button"
            onClick={() => setSelected(p.amount)}
            className="flex w-full items-center justify-between rounded-2xl p-4 text-left"
            style={{
              backgroundColor: t.bgCard,
              border: `1px solid ${selected === p.amount ? t.accentPrimary : t.borderSubtle}`,
            }}
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-bold" style={{ color: t.textPrimary }}>{p.amount} credits</span>
                {p.tag && <Pill theme={theme} label={p.tag} tone="info" />}
              </div>
              <p className="text-[12px]" style={{ color: t.textSecondary }}>Never expires</p>
            </div>
            <span className="text-[15px] font-bold" style={{ color: t.textPrimary }}>{p.price}</span>
          </button>
        ))}

        <Card theme={theme}>
          <div className="flex justify-between text-[13px]" style={{ color: t.textSecondary }}>
            <span>Subtotal + 18% GST</span>
            <span style={{ color: t.textPrimary }}>₹942.82</span>
          </div>
        </Card>

        <PrimaryButton theme={theme} label="Pay with UPI / Card (Razorpay)" onClick={() => onNavigate('plan-credits')} />
      </div>
    </div>
  );
}
