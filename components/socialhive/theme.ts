export type ThemeMode = 'dark' | 'light';
export type UIState = 'default' | 'loading' | 'empty' | 'error';

export const SOCIALHIVE_TOKENS = {
  dark: {
    bgPrimary: '#0A0812',
    bgSurface: '#14121B',
    bgCard: '#15111F',
    bgSecondary: '#1F1A2E',
    bgElevated: '#28223B',
    textPrimary: '#E6E0ED',
    textSecondary: '#CAC4D7',
    textMuted: '#8D869E',
    accentPrimary: '#8B6CFF',
    accentPrimaryText: '#CBBEFF',
    accentSecondary: '#FF7F57',
    accentTertiary: '#FFB964',
    borderSubtle: 'rgba(255, 255, 255, 0.08)',
    statusSuccess: '#3CCB8E',
    statusDanger: '#F26565',
    statusInfo: '#38BDF8',
    ctaGradient: 'linear-gradient(135deg, #977CFF 0%, #4B32D9 100%)',
  },
  light: {
    bgPrimary: '#FDF7FF',
    bgSurface: '#FFFFFF',
    bgCard: '#FFFFFF',
    bgSecondary: '#F2EAFF',
    bgElevated: '#EDE4FD',
    textPrimary: '#1D192A',
    textSecondary: '#484554',
    textMuted: '#797580',
    accentPrimary: '#6341D5',
    accentPrimaryText: '#4B21BD',
    accentSecondary: '#613ED2',
    accentTertiary: '#10B981',
    borderSubtle: 'rgba(29, 25, 42, 0.08)',
    statusSuccess: '#10B981',
    statusDanger: '#DC2626',
    statusInfo: '#0284C7',
    ctaGradient: 'linear-gradient(135deg, #8B6CFF 0%, #6341D5 100%)',
  },
} as const;

export interface ScreenDef {
  id: string;
  number: number;
  title: string;
  category:
    | 'Onboarding & Auth'
    | 'Home Dashboards'
    | 'Content & Calendar'
    | 'Approvals & Details'
    | 'Analytics, Media & Local'
    | 'Engagement & Auto-DM'
    | 'Notifications'
    | 'Account & Billing';
}

export const SCREENS: ScreenDef[] = [
  { id: 'sign-in', number: 1, title: 'Sign In / Welcome', category: 'Onboarding & Auth' },
  { id: 'verify-phone', number: 2, title: 'Verify your phone', category: 'Onboarding & Auth' },
  { id: 'connect-first', number: 3, title: 'Connect first account', category: 'Onboarding & Auth' },
  { id: 'welcome-empty', number: 4, title: 'Welcome (Empty State)', category: 'Onboarding & Auth' },

  { id: 'home-dark', number: 5, title: 'Home Dashboard (Dark)', category: 'Home Dashboards' },
  { id: 'home-light', number: 6, title: 'Home Dashboard v2 (Acme)', category: 'Home Dashboards' },
  { id: 'home-v3', number: 7, title: 'Home Dashboard v3', category: 'Home Dashboards' },

  { id: 'new-post', number: 8, title: 'New post', category: 'Content & Calendar' },
  { id: 'edit-post', number: 9, title: 'Edit post', category: 'Content & Calendar' },
  { id: 'calendar', number: 10, title: 'Calendar', category: 'Content & Calendar' },
  { id: 'all-posts', number: 11, title: 'All posts', category: 'Content & Calendar' },

  { id: 'approvals', number: 12, title: 'Approvals', category: 'Approvals & Details' },
  { id: 'post-detail', number: 13, title: 'Post detail', category: 'Approvals & Details' },

  { id: 'analytics', number: 14, title: 'Analytics', category: 'Analytics, Media & Local' },
  { id: 'media', number: 15, title: 'Media Library', category: 'Analytics, Media & Local' },
  { id: 'google-business', number: 16, title: 'Google Business', category: 'Analytics, Media & Local' },

  { id: 'comments-inbox', number: 17, title: 'Unified Comments Inbox', category: 'Engagement & Auto-DM' },
  { id: 'ig-auto-dm', number: 18, title: 'Instagram Auto DM', category: 'Engagement & Auto-DM' },
  { id: 'fb-auto-dm', number: 19, title: 'Facebook Auto DM', category: 'Engagement & Auto-DM' },
  { id: 'reviews', number: 20, title: 'Reviews', category: 'Engagement & Auto-DM' },
  { id: 'auto-reply', number: 21, title: 'Auto-reply', category: 'Engagement & Auto-DM' },

  { id: 'notif-inbox', number: 22, title: 'Notification Inbox', category: 'Notifications' },
  { id: 'notif-off', number: 23, title: 'Notifications Settings (Off)', category: 'Notifications' },
  { id: 'notif-on', number: 24, title: 'Notifications Settings (On)', category: 'Notifications' },

  { id: 'profile', number: 25, title: 'Profile', category: 'Account & Billing' },
  { id: 'connected-accounts', number: 26, title: 'Connected accounts', category: 'Account & Billing' },
  { id: 'add-account', number: 27, title: 'Add account', category: 'Account & Billing' },
  { id: 'plan-credits', number: 28, title: 'Plan & credits', category: 'Account & Billing' },
  { id: 'buy-credits', number: 29, title: 'Buy credits', category: 'Account & Billing' },
];
