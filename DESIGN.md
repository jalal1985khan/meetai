# SocialHive Business — Design System & UI Specification (`DESIGN.md`)

> **Single Source of Truth** for all SocialHive mobile UI/UX design and React Native (Expo) implementation.
> **Source:** [Stitch Project — SocialHive Business](https://stitch.google.com/projects/8745133919298189243) (29 Mobile Screens · Dark & Light Design Systems)
> **Authorities:** UI/UX Pro Max (design system) · Frontend Design (creative direction) · Expo Native UI (native implementation) · Apple HIG & Material Design 3 (platform conventions).

---

## 1. Product & User Journey

**SocialHive Business** is a mobile-first social media management, scheduling, engagement, and analytics platform for creators, studios, and local businesses.

### Core User Journeys (29 Screens)
1. **Onboarding & Auth (4)**: Sign In / Welcome (Google, Apple, Phone, Email) → 6-digit Phone OTP Verification → Connect First Account (LinkedIn, Instagram, Facebook) → Empty State & Setup Checklist.
2. **Home Dashboards (3 variants)**: Greeting + Workspace switcher, channel health / failed-post alerts, 7D/30D/90D performance chart, Next Up queue, Workspace approvals/failures, and AI credits.
3. **Content Creation & Scheduling (4)**: New Post (multi-channel picker, AI writing tools, media, first comment, tags, best-slot scheduling), Edit Post, Calendar (Month/Week/List), and All Posts (All/Scheduled/Published/Failed/Drafts).
4. **Approvals & Post Details (2)**: Team approval queue (*Request changes* / *Approve*) and Post Detail (preview, performance, activity).
5. **Analytics, Media & Local Business (3)**: Analytics (KPIs, daily reach, by channel, top posts), Media Library (storage quota, Drive backup, filters, upload FAB), and Google Business Profile (insights, reviews, posts).
6. **Engagement, Inbox & Automations (5)**: Unified Comments Inbox (AI Suggest / Auto-DM), Instagram Auto DM, Facebook Auto DM (keyword triggers), Google Reviews, and Star-Rating Auto-Reply rules.
7. **Notifications (3)**: Notification Inbox (All/Posts/Billing/Alerts) + Notification Settings (Off & On states).
8. **Account, Connections & Billing (5)**: Profile, Connected Accounts, Add Account (9-platform directory), Plan & Credits (Starter/Pro/Business), and Buy Credits (Razorpay/UPI/Card).

---

## 2. Design Principles

- **Mobile-First & Platform-Native**: Respect iOS (swipe-back gestures, native sheets, safe areas) and Android (edge-to-edge, predictive back, ripple/state layers).
- **Calm, High-Contrast SaaS Aesthetic**: Deep midnight-plum surfaces in Dark Mode (`#0A0812`–`#28223B`) with subtle ambient violet top-glows; crisp lavender-tinted off-white (`#FDF7FF` / `#FFFFFF`) in Light Mode.
- **Purposeful Hierarchy**: Use layered tonal surfaces and `rgba(255,255,255,0.08)` hairline borders instead of heavy drop shadows or unnecessary card clutter.
- **Accessible by Default**: Minimum `44×44 pt` (iOS) / `48×48 dp` (Android) touch targets, WCAG AA contrast (`≥ 4.5:1` body, `≥ 3:1` large text/UI), Dynamic Type support, and `accessibilityLabel` / `accessibilityRole` on all interactive elements.

---

## 3. Color System (Light & Dark Modes)

All colors are semantic tokens. Never hardcode hex values in components; always reference theme tokens.

| Token | Dark Mode (*Social Management Platform*) | Light Mode (*SocialHive Business*) | Usage |
| :--- | :--- | :--- | :--- |
| `bg.primary` | `#0A0812` | `#FDF7FF` | Main app canvas |
| `bg.surface` | `#14121B` | `#FFFFFF` | Sticky headers, base surface |
| `bg.card` | `#15111F` | `#FFFFFF` | Primary cards |
| `bg.secondary` | `#1F1A2E` | `#F2EAFF` | Pills, secondary containers |
| `bg.elevated` | `#28223B` | `#EDE4FD` | Bottom sheets, elevated modals |
| `text.primary` | `#E6E0ED` | `#1D192A` | Headings, primary body copy |
| `text.secondary` | `#CAC4D7` | `#484554` | Metadata, timestamps, subtitles |
| `accent.primary` | `#8B6CFF` | `#6341D5` | Brand violet (active states, links) |
| `accent.primaryText` | `#CBBEFF` | `#4B21BD` | Highlighted violet text |
| `accent.gradient` | `#977CFF` → `#4B32D9` | `#8B6CFF` → `#6341D5` | Primary CTA buttons |
| `accent.secondary` | `#FF7F57` | `#613ED2` | Coral/terracotta (dark) / soft violet (light) |
| `accent.tertiary` | `#BC7500` (`#FFB964` T80) | `#10B981` (`#4EDEA3` live) | Amber/Gold (dark) / Emerald (light) |
| `border.subtle` | `rgba(255, 255, 255, 0.08)` | `rgba(29, 25, 42, 0.08)` | Hairline dividers & card borders |
| `status.success` | `#3CCB8E` | `#10B981` | Confirmations, live channel status |
| `status.danger` | `#F26565` | `#DC2626` | Failed posts, destructive actions |
| `status.info` | `#38BDF8` | `#0284C7` | Informational badges |

---

## 4. Typography & Iconography

- **Primary Typeface**: **Plus Jakarta Sans** (`400`, `500`, `600`, `700`, `800`) across Headline, Body, and Label.
- **Editorial Display Accent**: **Instrument Serif** (italic, `400`, `26px`) paired inline on greetings (e.g., `Good *morning*, Jalal`).
- **Icon System**: **Material Symbols Outlined**.

| Role | Size / Line Height | Weight | Tracking | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `display` | `28 / 36` | `700` | `-0.4` | Onboarding titles, Light Headline Lg |
| `title` | `22 / 28` | `700` | `-0.2` | Screen headers |
| `heading` | `17 / 22` | `700` | `-0.1` | Section headers, sheet titles |
| `body` | `15 / 21` | `400` | `0` | Post content, descriptions |
| `label` | `15 / 20` | `600` | `0` | Primary buttons, author names |
| `caption` | `13 / 19` | `400` | `0` | Timestamps, secondary metadata |
| `overline` | `11 / 14` | `700` | `0.05em` | Section kickers (`NEXT UP`, `WORKSPACE`) |

---

## 5. Spacing, Radius & Layout

- **Viewport**: Mobile portrait (`390px`–`448px` max-width).
- **Horizontal Margin**: `20px` (`px-margin`).
- **Grid Gutter**: `12px` (`gap-gutter`).
- **Corner Radius**:
  - `8px` (`sm`): Base token for inputs, small buttons
  - `12px`–`16px` (`rounded-xl` / `rounded-2xl`): Cards, KPI tiles
  - `20px` (`rounded-[20px]`): Bottom sheets, featured cards
  - `9999px` (`rounded-full`): Filter chips, avatars, status pills
- **Navigation**:
  - Sticky translucent header (`backdrop-blur-md`).
  - Fixed bottom tab bar: `Home`, `Calendar`, central `+` (Create Post), `Approvals`, `Profile` (Dark) / `Home`, `Calendar`, `Analytics`, `Inbox` (Light).

---

## 6. Required UI States (Every Screen)

1. **Loading**: Skeleton placeholders matching exact card/list geometry.
2. **Empty**: Clear icon, concise copy, and a single primary CTA (e.g., *"Your week is empty — Create first post"*).
3. **Success**: Optimistic UI updates, non-blocking toast, and light haptic feedback.
4. **Error**: Human-readable message, offline detection, and **Retry** action.

---

## 7. Motion, Haptics & Review Checklist

- **Motion**: `react-native-reanimated` (`withSpring` / `withTiming`, `180ms–280ms` sheets, `120ms` press scale `0.97`), respecting `useReducedMotion()`.
- **Haptics** (`expo-haptics`): `Light` on tab/chip/like, `Success` on publish/save, `Error` on validation/request failure.
- **Review Checklist**: Verify visual hierarchy, Light & Dark mode parity, `≥ 44×44 pt` targets, WCAG AA contrast, Dynamic Type, safe areas, and all 4 UI states before marking any screen complete.
