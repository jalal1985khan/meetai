'use client';

import React, { useState } from 'react';
import { MapPin, Star, Upload, Zap } from 'lucide-react';
import { BottomNav, Card, MobileHeader, Pill, PrimaryButton, ToggleSwitch, useTokens } from '../primitives';
import { ThemeMode } from '../theme';

interface ScreenProps {
  theme: ThemeMode;
  onNavigate: (id: string) => void;
}

export function AnalyticsScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const [range, setRange] = useState<'7D' | '30D' | '90D'>('7D');
  const metrics = [
    { label: 'Impressions', value: '48.2K', delta: '+12%', positive: true },
    { label: 'Engagement', value: '3.4K', delta: '+8%', positive: true },
    { label: 'Followers', value: '+146', delta: '+4%', positive: true },
    { label: 'Clicks', value: '812', delta: '-3%', positive: false },
  ];
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Analytics" onBack={() => onNavigate('home-dark')} />
      <div className="flex-1 space-y-4 p-5">
        <div className="flex gap-2">
          {(['7D', '30D', '90D'] as const).map((r) => (
            <Pill key={r} theme={theme} label={r} active={range === r} onClick={() => setRange(r)} />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {metrics.map((m) => (
            <Card key={m.label} theme={theme}>
              <p className="text-[12px]" style={{ color: t.textSecondary }}>{m.label}</p>
              <p className="mt-1 text-[20px] font-bold" style={{ color: t.textPrimary }}>{m.value}</p>
              <p className="text-[11px] font-semibold" style={{ color: m.positive ? t.statusSuccess : t.statusDanger }}>
                {m.delta}
              </p>
            </Card>
          ))}
        </div>
        <Card theme={theme}>
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>Daily reach</span>
          <div className="mt-4 flex h-24 items-end gap-2">
            {[35, 50, 62, 48, 80, 74, 95].map((h, i) => (
              <div key={i} className="flex-1 rounded-t-md" style={{ height: `${h}%`, background: t.ctaGradient }} />
            ))}
          </div>
        </Card>
      </div>
      <BottomNav theme={theme} activeTab="analytics" onNavigate={onNavigate} variant="light" />
    </div>
  );
}

export function MediaLibraryScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader
        theme={theme}
        title="Media"
        subtitle="2.4 GB of 10 GB · Drive synced"
        onBack={() => onNavigate('home-dark')}
        right={
          <button type="button" className="flex h-9 w-9 items-center justify-center rounded-full text-white" style={{ background: t.ctaGradient }}>
            <Upload className="h-4 w-4" />
          </button>
        }
      />
      <div className="flex-1 space-y-4 p-5">
        <div className="flex gap-2 overflow-x-auto">
          {['All', 'Images', 'Videos', 'Unused'].map((f, i) => (
            <Pill key={f} theme={theme} label={f} active={i === 0} />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {['0:18', 'IMG', '0:42', 'IMG', 'IMG', '1:05'].map((tag, i) => (
            <div
              key={i}
              className="relative flex aspect-square items-end rounded-xl p-2"
              style={{ backgroundColor: t.bgSecondary, border: `1px solid ${t.borderSubtle}` }}
            >
              <span className="rounded-md bg-black/50 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                {tag}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GoogleBusinessScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Google Business" onBack={() => onNavigate('home-dark')} right={<Pill theme={theme} label="Verified" tone="success" />} />
      <div className="flex-1 space-y-4 p-5">
        <Card theme={theme}>
          <p className="text-[17px] font-bold" style={{ color: t.textPrimary }}>Hive Studio Cafe</p>
          <p className="mt-1 flex items-center gap-1 text-[12px]" style={{ color: t.textSecondary }}>
            <MapPin className="h-3.5 w-3.5" /> Indiranagar, Bengaluru · Open until 10 PM
          </p>
        </Card>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { label: 'Views', value: '4.1K' },
            { label: 'Calls', value: '128' },
            { label: 'Directions', value: '312' },
          ].map((s) => (
            <Card key={s.label} theme={theme} className="text-center p-3">
              <p className="text-[18px] font-bold" style={{ color: t.textPrimary }}>{s.value}</p>
              <p className="text-[11px]" style={{ color: t.textSecondary }}>{s.label}</p>
            </Card>
          ))}
        </div>
        <PrimaryButton theme={theme} label="Create Google post" onClick={() => onNavigate('new-post')} />
      </div>
    </div>
  );
}

export function CommentsInboxScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Comments Inbox" right={<Pill theme={theme} label="12" tone="info" />} />
      <div className="flex-1 space-y-3 p-5">
        <div className="flex gap-2 overflow-x-auto">
          {['All', 'Instagram', 'Facebook', 'LinkedIn', 'Unreplied'].map((f, i) => (
            <Pill key={f} theme={theme} label={f} active={i === 0} />
          ))}
        </div>
        {[
          { user: '@ria.designs', text: 'Love this palette! Which font did you use?', status: 'AI Suggest' },
          { user: '@marcus_dev', text: 'PRICE please! Looking for team plan.', status: 'Auto-DM Sent' },
        ].map((c) => (
          <Card key={c.user} theme={theme} className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold" style={{ color: t.textPrimary }}>{c.user}</span>
              <Pill theme={theme} label={c.status} tone={c.status.includes('Sent') ? 'success' : 'info'} />
            </div>
            <p className="text-[13px]" style={{ color: t.textSecondary }}>{c.text}</p>
          </Card>
        ))}
      </div>
      <BottomNav theme={theme} activeTab="comments-inbox" onNavigate={onNavigate} variant="light" />
    </div>
  );
}

export function IgAutoDmScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const [active, setActive] = useState(true);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Instagram Auto DM" subtitle="@socialhive.studio" onBack={() => onNavigate('comments-inbox')} />
      <div className="flex-1 space-y-4 p-5">
        <Card theme={theme} className="flex items-center justify-between">
          <div>
            <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>Reel & Post Comment Trigger</p>
            <p className="text-[12px]" style={{ color: t.textSecondary }}>2 of 3 rules active</p>
          </div>
          <ToggleSwitch theme={theme} checked={active} onChange={() => setActive(!active)} label="Toggle IG Auto DM" />
        </Card>
        <Card theme={theme}>
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>DM Flow Preview</span>
          <p className="mt-2 text-[13px]" style={{ color: t.textPrimary }}>
            &ldquo;Hey! Thanks for commenting ✨ Here&apos;s the link to our SocialHive Business guide.&rdquo;
          </p>
        </Card>
      </div>
    </div>
  );
}

export function FbAutoDmScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Facebook Auto DM" subtitle="SocialHive Business" onBack={() => onNavigate('comments-inbox')} />
      <div className="flex-1 space-y-4 p-5">
        <Card theme={theme}>
          <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>Comment-to-DM Keywords</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {['PRICE', 'LINK', 'DEMO'].map((kw) => (
              <Pill key={kw} theme={theme} label={kw} active />
            ))}
            <Pill theme={theme} label="+ Add keyword" />
          </div>
        </Card>
      </div>
    </div>
  );
}

export function ReviewsScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Reviews" onBack={() => onNavigate('google-business')} />
      <div className="flex-1 space-y-4 p-5">
        <Card theme={theme} className="flex items-center justify-between">
          <div>
            <p className="text-[24px] font-bold" style={{ color: t.textPrimary }}>4.6 / 5.0</p>
            <p className="text-[12px]" style={{ color: t.textSecondary }}>312 reviews · 92% response rate</p>
          </div>
          <Star className="h-7 w-7" style={{ color: t.accentTertiary }} />
        </Card>
        <Card theme={theme}>
          <p className="text-[13px] font-semibold" style={{ color: t.textPrimary }}>Ananya S. · ★★★★★</p>
          <p className="mt-1 text-[13px]" style={{ color: t.textSecondary }}>
            Great coffee and super fast Wi-Fi for remote work!
          </p>
        </Card>
      </div>
    </div>
  );
}

export function AutoReplyScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const [enabled, setEnabled] = useState(true);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Auto-reply" onBack={() => onNavigate('reviews')} />
      <div className="flex-1 space-y-3 p-5">
        {[
          { stars: '5 Stars', rule: 'Thank & invite back' },
          { stars: '4 Stars', rule: 'Thank & ask for feedback' },
          { stars: '1–2 Stars', rule: 'Escalate to manager' },
        ].map((r) => (
          <Card key={r.stars} theme={theme} className="flex items-center justify-between">
            <div>
              <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>{r.stars}</p>
              <p className="text-[12px]" style={{ color: t.textSecondary }}>{r.rule}</p>
            </div>
            <ToggleSwitch theme={theme} checked={enabled} onChange={() => setEnabled(!enabled)} label={`Toggle ${r.stars}`} />
          </Card>
        ))}
        <Card theme={theme} className="flex items-center gap-2.5">
          <Zap className="h-4 w-4" style={{ color: t.accentPrimary }} />
          <span className="text-[13px]" style={{ color: t.textPrimary }}>Brand voice: Warm & concise</span>
        </Card>
      </div>
    </div>
  );
}
