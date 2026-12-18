import { calendarConnection, docsConnection } from "@/lib/google-connection"
import { hubspotConnection } from "@/lib/hubspot"
import { auth } from "@/auth"
import { listMeetings } from "@/lib/meetings/service"
import { prisma } from "@/lib/db"
import { availableNotes, notePreferences } from "@/lib/note-preferences"
import { redirect } from "next/navigation"
import { Workspace } from "@/components/workspace/workspace"
const views = [
  "overview",
  "calls",
  "decks",
  "templates",
  "email",
  "integrations",
  "settings",
  "profile",
  "calendar",
]
export async function loadWorkspace(view: string, selected?: string) {
  const i = Math.max(0, views.indexOf(view))
  const session = await auth()
  const id = session?.user?.id

  if (!id) redirect("/?auth=required")
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      accounts: { select: { provider: true } },
    },
  })
  if (!user) redirect("/?auth=required")
  const google = user.accounts.some((a) => a.provider === "google")
  const meetings = await listMeetings(user.id)
  const activeStatuses = new Set([
    "created",
    "connecting",
    "live",
    "paused",
    "stopping",
    "finalizing",
    "degraded",
  ])
  const rows = meetings.map((m) => {
    const saved = !!m.document?.lockedAt
    const active = !["ready", "failed"].includes(m.status)
    const stage = saved
      ? "PPT Saved"
      : active
        ? m.status === "awaiting_consent"
          ? "Pending"
          : "In progress"
        : m.document?.approvedAt
          ? "Template Lock"
          : "Doc Review"
    const durationMinutes =
      m.endedAt && m.startedAt
        ? Math.max(
            1,
            Math.round((m.endedAt.getTime() - m.startedAt.getTime()) / 60000)
          )
        : m.startedAt && activeStatuses.has(m.status)
          ? Math.max(0, Math.round((Date.now() - m.startedAt.getTime()) / 60000))
          : m.startedAt
            ? 1
            : 0
    const speakers = `${m.participants.length} ${
      m.participants.length === 1 ? "speaker" : "speakers"
    }${durationMinutes > 0 ? ` · ${durationMinutes} min` : ""}`
    const template =
      m.document?.lockedAt && m.document?.template
        ? `${m.document.template} (Locked)`
        : m.template
          ? `${m.template} (Selected)`
          : "Pending Template Lock"
    const actions = saved
      ? ["Download PPT", "Send Email"]
      : active
        ? ["Open meeting"]
        : m.document?.approvedAt
          ? ["Choose template"]
          : ["Review Google Doc", "Approve & Lock"]
    return {
      id: m.id,
      title: m.title,
      client:
        m.sourceMode === "manual_import"
          ? "Recording"
          : m.provider === "google_meet"
            ? "Google Meet"
            : m.provider,
      stage,
      status: stage,
      rawStatus: m.status,
      createdAt: m.createdAt.toISOString(),
      startedAt: m.startedAt ? m.startedAt.toISOString() : null,
      endedAt: m.endedAt ? m.endedAt.toISOString() : null,
      durationMinutes,
      language: m.language,
      preferredTemplate: m.template,
      hasGoogleDoc: !!m.document?.googleDocId,
      speakers,
      template,
      meta: i === 2 ? template + " · " + speakers : speakers,
      actions,
      primary: actions[0],
      secondary: actions[1] ?? "View details",
      badge: saved
        ? "bg-[#E6F4EA] text-[#165B31]"
        : active
          ? "bg-[#E8F0FE] text-[#1B4D89]"
          : "bg-[#FDF3DC] text-[#7A4E0B]",
    }
  })
  const review = meetings.find(
    (m) => !m.document?.lockedAt && ["ready", "failed"].includes(m.status)
  )
  const draft =
    i === 2 && review
      ? await prisma.meeting.findUnique({
          where: { id: review.id, userId: user.id },
          select: {
            state: { select: { summary: true } },
            document: { select: { body: true } },
          },
        })
      : null
  const prefs = await notePreferences(id)
  const fields: Record<string, string> = {
    linked: google ? "Google Synced" : "Account",
    identity: google
      ? "Your name and photo are synced from your Google account."
      : "Your sign-in provider manages your name and email.",
    sync: google ? "Sync Google Profile" : "Refresh Profile",
    status: prefs?.live || prefs?.summary ? "Active" : "Off",
    notes:
      "Choose when to generate notes. Unavailable options are disabled by the server.",
    user: user.name || "My account",
    initials: (user.name || "Me")
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2),
    email: user.email || "",
    count: String(rows.length),
    title: review?.title ?? "No pending documents",
    excerpt:
      draft?.document?.body.slice(0, 420) ||
      draft?.state?.summary ||
      "Open a completed meeting to review its minutes.",
  }
  return {
    i,
    fields,
    selected,
    rows,
    prefs,
    google,
    user: id,
    docs: await docsConnection(id),
    calendar: await calendarConnection(id),
    hubspot: await hubspotConnection(id),
    available: availableNotes(),
    review: review?.id,
    mail: !!(
      process.env.RESEND_API_KEY?.trim() &&
      process.env.MEETING_EMAIL_FROM?.trim()
    ),
  }
}
export type WorkspaceData = Awaited<ReturnType<typeof loadWorkspace>>
export async function WorkspacePage({
  view,
  meeting,
}: {
  view: string
  meeting?: string
}) {
  const data = await loadWorkspace(view, meeting)
  return <Workspace key={view + meeting} data={data} />
}
