'use client';

import React, { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { SCREENS, SOCIALHIVE_TOKENS, ThemeMode, UIState } from '@/components/socialhive/theme';
import { EmptyState, ErrorState, SkeletonState } from '@/components/socialhive/primitives';
import {
  ConnectFirstAccountScreen,
  HomeDarkScreen,
  HomeLightScreen,
  HomeV3Screen,
  SignInScreen,
  VerifyPhoneScreen,
  WelcomeEmptyScreen,
} from '@/components/socialhive/screens/onboarding-home';
import {
  AllPostsScreen,
  ApprovalsScreen,
  CalendarScreen,
  EditPostScreen,
  NewPostScreen,
  PostDetailScreen,
} from '@/components/socialhive/screens/content-approvals';
import {
  AnalyticsScreen,
  AutoReplyScreen,
  CommentsInboxScreen,
  FbAutoDmScreen,
  GoogleBusinessScreen,
  IgAutoDmScreen,
  MediaLibraryScreen,
  ReviewsScreen,
} from '@/components/socialhive/screens/analytics-engagement';
import {
  AddAccountScreen,
  BuyCreditsScreen,
  ConnectedAccountsScreen,
  NotificationInboxScreen,
  NotificationsOffScreen,
  NotificationsOnScreen,
  PlanCreditsScreen,
  ProfileScreen,
} from '@/components/socialhive/screens/notifications-account';

export default function SocialHiveShowcasePage() {
  const [activeId, setActiveId] = useState<string>('sign-in');
  const [history, setHistory] = useState<string[]>(['sign-in']);
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [uiState, setUiState] = useState<UIState>('default');

  const t = SOCIALHIVE_TOKENS[theme];
  const currentScreen = SCREENS.find((s) => s.id === activeId) ?? SCREENS[0];

  const handleSelectScreen = (id: string) => {
    setActiveId(id);
    setHistory((prev) => [...prev, id]);
    setUiState('default');
    if (id === 'home-light') setTheme('light');
  };

  const handleResetFlow = () => {
    setActiveId('sign-in');
    setHistory(['sign-in']);
    setUiState('default');
  };

  const renderScreen = () => {
    if (uiState === 'loading') return <SkeletonState theme={theme} />;
    if (uiState === 'empty') {
      return (
        <EmptyState
          theme={theme}
          title={`No data in ${currentScreen.title}`}
          description="This is the empty state preview for this screen."
          onAction={() => setUiState('default')}
        />
      );
    }
    if (uiState === 'error') return <ErrorState theme={theme} onRetry={() => setUiState('default')} />;

    switch (activeId) {
      case 'sign-in':
        return <SignInScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'verify-phone':
        return <VerifyPhoneScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'connect-first':
        return <ConnectFirstAccountScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'welcome-empty':
        return <WelcomeEmptyScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'home-dark':
        return <HomeDarkScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'home-light':
        return <HomeLightScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'home-v3':
        return <HomeV3Screen theme={theme} onNavigate={handleSelectScreen} />;
      case 'new-post':
        return <NewPostScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'edit-post':
        return <EditPostScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'calendar':
        return <CalendarScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'all-posts':
        return <AllPostsScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'approvals':
        return <ApprovalsScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'post-detail':
        return <PostDetailScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'analytics':
        return <AnalyticsScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'media':
        return <MediaLibraryScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'google-business':
        return <GoogleBusinessScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'comments-inbox':
        return <CommentsInboxScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'ig-auto-dm':
        return <IgAutoDmScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'fb-auto-dm':
        return <FbAutoDmScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'reviews':
        return <ReviewsScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'auto-reply':
        return <AutoReplyScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'notif-inbox':
        return <NotificationInboxScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'notif-off':
        return <NotificationsOffScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'notif-on':
        return <NotificationsOnScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'profile':
        return <ProfileScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'connected-accounts':
        return <ConnectedAccountsScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'add-account':
        return <AddAccountScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'plan-credits':
        return <PlanCreditsScreen theme={theme} onNavigate={handleSelectScreen} />;
      case 'buy-credits':
        return <BuyCreditsScreen theme={theme} onNavigate={handleSelectScreen} />;
      default:
        return <HomeDarkScreen theme={theme} onNavigate={handleSelectScreen} />;
    }
  };

  const categories = Array.from(new Set(SCREENS.map((s) => s.category)));

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col lg:flex-row">
      {/* Left Sidebar: All 29 Screens */}
      <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-white/10 p-5 overflow-y-auto max-h-[40vh] lg:max-h-screen">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-base font-bold text-white">SocialHive Business</h1>
            <p className="text-xs text-neutral-400">29 Mobile Screens · Light & Dark</p>
          </div>
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>

        <div className="mb-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleResetFlow}
            className="rounded-lg bg-violet-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-violet-500"
          >
            Restart Flow (Sign In)
          </button>
          <span className="text-[11px] text-neutral-400">
            Step {history.length} · #{currentScreen.number}
          </span>
        </div>

        <div className="mb-4 flex gap-1.5">
          {(['default', 'loading', 'empty', 'error'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setUiState(st)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize ${
                uiState === st ? 'bg-violet-600 text-white' : 'bg-white/5 text-neutral-400 hover:bg-white/10'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {categories.map((cat) => (
            <div key={cat}>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-500">{cat}</p>
              <div className="space-y-1">
                {SCREENS.filter((s) => s.category === cat).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectScreen(s.id)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      activeId === s.id
                        ? 'bg-violet-600/25 text-violet-200 font-semibold'
                        : 'text-neutral-300 hover:bg-white/5'
                    }`}
                  >
                    <span className="w-5 text-[11px] text-neutral-500">{s.number}.</span>
                    <span className="truncate">{s.title}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Center: Mobile Device Frame */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 lg:p-10">
        <div
          className="relative w-full max-w-[390px] min-h-[740px] max-h-[844px] overflow-y-auto rounded-[36px] shadow-2xl"
          style={{
            backgroundColor: t.bgPrimary,
            border: `1px solid ${t.borderSubtle}`,
          }}
        >
          {theme === 'dark' && (
            <div
              className="pointer-events-none absolute -top-20 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full opacity-30 blur-[80px]"
              style={{ background: '#8B6CFF' }}
            />
          )}
          <div className="relative z-10">{renderScreen()}</div>
        </div>
      </main>
    </div>
  );
}
