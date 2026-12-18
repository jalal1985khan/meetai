'use client';

import React, { useState } from 'react';
import { Calendar as CalIcon, Hash, Image as ImageIcon, MessageSquare, Sparkles, Wand2 } from 'lucide-react';
import { BottomNav, Card, MobileHeader, Pill, PrimaryButton, ToggleSwitch, useTokens } from '../primitives';
import { ThemeMode } from '../theme';

interface ScreenProps {
  theme: ThemeMode;
  onNavigate: (id: string) => void;
}

export function NewPostScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const [tab, setTab] = useState('All');
  const [thread, setThread] = useState(false);
  const [caption, setCaption] = useState(
    'Shipping our new dark & light design system for SocialHive Business. Built for calm, high-contrast mobile workflows.'
  );
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader
        theme={theme}
        title="New post"
        onBack={() => onNavigate('home-dark')}
        right={
          <button type="button" onClick={() => onNavigate('post-detail')} className="text-[13px] font-semibold" style={{ color: t.accentPrimaryText }}>
            Preview
          </button>
        }
      />
      <div className="flex-1 space-y-4 p-5">
        <div className="flex gap-2 overflow-x-auto">
          {['All', 'LinkedIn', 'Instagram'].map((ch) => (
            <Pill key={ch} theme={theme} label={ch} active={tab === ch} onClick={() => setTab(ch)} />
          ))}
        </div>

        <Card theme={theme}>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={4}
            className="w-full resize-none bg-transparent text-[14px] outline-none"
            style={{ color: t.textPrimary }}
          />
          <div className="mt-2 flex items-center justify-between text-[11px]" style={{ color: t.textMuted }}>
            <span>{caption.length} / 3000</span>
            <div className="flex items-center gap-2">
              <span>Thread</span>
              <ToggleSwitch theme={theme} checked={thread} onChange={() => setThread(!thread)} label="Toggle thread" />
            </div>
          </div>
        </Card>

        <div className="flex flex-wrap gap-2">
          {['Rewrite', 'Shorten', 'Hashtags', 'Emoji', 'Translate', 'Image'].map((tool) => (
            <button
              key={tool}
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium"
              style={{ backgroundColor: t.bgSecondary, color: t.accentPrimaryText }}
            >
              <Wand2 className="h-3.5 w-3.5" />
              {tool}
            </button>
          ))}
        </div>

        <Card theme={theme} className="space-y-3">
          <div className="flex items-center justify-between text-[13px]" style={{ color: t.textPrimary }}>
            <span className="flex items-center gap-2"><ImageIcon className="h-4 w-4" /> Media</span>
            <span style={{ color: t.textMuted }}>Add photo / video</span>
          </div>
          <div className="flex items-center justify-between text-[13px]" style={{ color: t.textPrimary }}>
            <span className="flex items-center gap-2"><MessageSquare className="h-4 w-4" /> First comment</span>
            <span style={{ color: t.textMuted }}>Optional</span>
          </div>
          <div className="flex items-center justify-between text-[13px]" style={{ color: t.textPrimary }}>
            <span className="flex items-center gap-2"><Hash className="h-4 w-4" /> Tags</span>
            <span style={{ color: t.textMuted }}>#launch</span>
          </div>
        </Card>

        <PrimaryButton theme={theme} label="Schedule · Best slot (4:30 PM)" onClick={() => onNavigate('calendar')} />
      </div>
    </div>
  );
}

export function EditPostScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Edit post" subtitle="Scheduled · Dec 18, 4:30 PM" onBack={() => onNavigate('all-posts')} />
      <div className="flex-1 space-y-4 p-5">
        <div className="flex gap-2">
          <Pill theme={theme} label="LinkedIn" active />
          <Pill theme={theme} label="Instagram" />
        </div>
        <Card theme={theme}>
          <p className="text-[14px] leading-relaxed" style={{ color: t.textPrimary }}>
            How our team cut content approval cycles by 60% using unified mobile queues.
          </p>
        </Card>
        <PrimaryButton theme={theme} label="Save changes" onClick={() => onNavigate('all-posts')} />
      </div>
    </div>
  );
}

export function CalendarScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const [view, setView] = useState<'Month' | 'Week' | 'List'>('Month');
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader
        theme={theme}
        title="December 2026"
        right={<CalIcon className="h-5 w-5" style={{ color: t.textSecondary }} />}
      />
      <div className="flex-1 space-y-4 p-5">
        <div className="flex gap-2">
          {(['Month', 'Week', 'List'] as const).map((v) => (
            <Pill key={v} theme={theme} label={v} active={view === v} onClick={() => setView(v)} />
          ))}
        </div>

        <Card theme={theme}>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold" style={{ color: t.textMuted }}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <div key={i} className="py-1">{d}</div>
            ))}
            {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => {
              const active = day === 10;
              const hasPost = [4, 10, 14, 18, 22].includes(day);
              return (
                <div
                  key={day}
                  className="flex flex-col items-center justify-center rounded-lg py-1.5 text-[12px] font-medium"
                  style={{
                    backgroundColor: active ? t.accentPrimary : 'transparent',
                    color: active ? '#FFFFFF' : t.textPrimary,
                  }}
                >
                  {day}
                  {hasPost && (
                    <span
                      className="mt-0.5 h-1 w-1 rounded-full"
                      style={{ backgroundColor: active ? '#FFFFFF' : t.accentSecondary }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        <div className="space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>
            Dec 10 · 2 Scheduled
          </span>
          <Card theme={theme} className="flex items-center justify-between">
            <div>
              <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>Product launch teaser</p>
              <p className="text-[12px]" style={{ color: t.textSecondary }}>4:30 PM · Instagram</p>
            </div>
            <Pill theme={theme} label="Edit" onClick={() => onNavigate('edit-post')} />
          </Card>
        </div>
      </div>
      <BottomNav theme={theme} activeTab="calendar" onNavigate={onNavigate} />
    </div>
  );
}

export function AllPostsScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  const [filter, setFilter] = useState('All (24)');
  const filters = ['All (24)', 'Scheduled (12)', 'Published (8)', 'Failed (2)', 'Drafts (2)'];
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="All posts" onBack={() => onNavigate('home-dark')} />
      <div className="flex-1 space-y-4 p-5">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {filters.map((f) => (
            <Pill key={f} theme={theme} label={f} active={filter === f} onClick={() => setFilter(f)} />
          ))}
        </div>

        <div className="space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>Today</span>
          <Card theme={theme} className="flex items-center justify-between">
            <div>
              <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>Q4 Design System Sneak Peek</p>
              <p className="text-[12px]" style={{ color: t.textSecondary }}>LinkedIn · 4:30 PM</p>
            </div>
            <Pill theme={theme} label="Scheduled" tone="info" />
          </Card>
          <Card theme={theme} className="flex items-center justify-between">
            <div>
              <p className="text-[14px] font-semibold" style={{ color: t.textPrimary }}>Reel: 3 tips for social teams</p>
              <p className="text-[12px]" style={{ color: t.statusDanger }}>Instagram · Token expired</p>
            </div>
            <Pill theme={theme} label="Retry" tone="danger" />
          </Card>
        </div>
      </div>
    </div>
  );
}

export function ApprovalsScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Approvals" right={<Pill theme={theme} label="4 pending" tone="warning" />} />
      <div className="flex-1 space-y-3 p-5">
        {[
          { title: 'Holiday Campaign Hero', author: 'Maya · Instagram', time: 'Tomorrow, 10:00 AM' },
          { title: 'Customer Case Study #14', author: 'Alex · LinkedIn', time: 'Dec 12, 2:00 PM' },
        ].map((item) => (
          <Card key={item.title} theme={theme} className="space-y-3">
            <div>
              <p className="text-[15px] font-semibold" style={{ color: t.textPrimary }}>{item.title}</p>
              <p className="text-[12px]" style={{ color: t.textSecondary }}>{item.author} · {item.time}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="h-9 rounded-xl text-[12px] font-semibold"
                style={{ backgroundColor: t.bgSecondary, color: t.textPrimary }}
              >
                Request changes
              </button>
              <button
                type="button"
                className="h-9 rounded-xl text-[12px] font-semibold text-white"
                style={{ background: t.ctaGradient }}
              >
                Approve
              </button>
            </div>
          </Card>
        ))}
      </div>
      <BottomNav theme={theme} activeTab="approvals" onNavigate={onNavigate} />
    </div>
  );
}

export function PostDetailScreen({ theme, onNavigate }: ScreenProps) {
  const t = useTokens(theme);
  return (
    <div className="flex min-h-[740px] flex-col">
      <MobileHeader theme={theme} title="Post detail" onBack={() => onNavigate('all-posts')} right={<Pill theme={theme} label="Scheduled" tone="info" />} />
      <div className="flex-1 space-y-4 p-5">
        <Card theme={theme}>
          <div className="flex items-center gap-2 text-[12px] font-semibold" style={{ color: t.accentPrimaryText }}>
            <Sparkles className="h-4 w-4" /> Instagram & LinkedIn
          </div>
          <p className="mt-2 text-[14px] leading-relaxed" style={{ color: t.textPrimary }}>
            Shipping our new dark & light design system for SocialHive Business. Built for calm, high-contrast mobile workflows.
          </p>
        </Card>
        <Card theme={theme}>
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: t.textMuted }}>Activity</span>
          <p className="mt-2 text-[13px]" style={{ color: t.textSecondary }}>• Approved by Jalal · 10m ago</p>
          <p className="mt-1 text-[13px]" style={{ color: t.textSecondary }}>• Scheduled for Today, 4:30 PM</p>
        </Card>
      </div>
    </div>
  );
}
