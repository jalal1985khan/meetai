import { requireUser, HttpError, jsonError } from "@/lib/api"
import { prisma } from "@/lib/db"
import { calendarScope, driveScope } from "@/lib/google-connection"

const MEETING_URL_REGEX =
  /https?:\/\/(?:meet\.google\.com\/[a-z0-9-]+|[a-z0-9.-]*zoom\.us\/j\/[^\s"<>]+|teams\.microsoft\.com\/l\/meetup-join\/[^\s"<>]+)/i

type CalendarEventItem = {
  id?: string
  summary?: string
  start?: { dateTime?: string; date?: string }
  end?: { dateTime?: string; date?: string }
  hangoutLink?: string
  location?: string
  description?: string
  attendees?: Array<{ email?: string }>
  conferenceData?: {
    entryPoints?: Array<{ entryPointType?: string; uri?: string }>
  }
}

async function getCalendarToken(userId: string) {
  const account = await prisma.account.findFirst({
    where: { provider: "google", userId },
  })
  if (
    !account?.scope?.split(" ").includes(calendarScope) ||
    !account.refresh_token
  ) {
    throw new HttpError(409, "Connect Google Calendar in Integrations first.")
  }
  if (
    account.access_token &&
    (account.expires_at || 0) > Math.floor(Date.now() / 1000) + 60
  ) {
    return account.access_token
  }
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    signal: AbortSignal.timeout(12000),
    body: new URLSearchParams({
      client_id:
        process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID || "",
      client_secret:
        process.env.AUTH_GOOGLE_SECRET ||
        process.env.GOOGLE_CLIENT_SECRET ||
        "",
      grant_type: "refresh_token",
      refresh_token: account.refresh_token,
    }),
  }).catch(() => {
    throw new HttpError(502, "Google Calendar token refresh failed.")
  })
  if (!res.ok) {
    throw new HttpError(
      409,
      "Reconnect Google Calendar in Integrations with the same Google account."
    )
  }
  const data = (await res.json()) as {
    access_token: string
    expires_in: number
  }
  await prisma.account.update({
    where: { id: account.id },
    data: {
      access_token: data.access_token,
      expires_at: Math.floor(Date.now() / 1000) + data.expires_in,
    },
  })
  return data.access_token
}

function extractMeetUrl(event: CalendarEventItem): string | null {
  if (event.hangoutLink) return event.hangoutLink
  const videoEntry = event.conferenceData?.entryPoints?.find(
    (entry) => entry.entryPointType === "video" && entry.uri
  )
  if (videoEntry?.uri) return videoEntry.uri
  const text = `${event.location ?? ""}\n${event.description ?? ""}`
  const match = text.match(MEETING_URL_REGEX)
  return match ? match[0] : null
}

export async function GET(request: Request) {
  try {
    const { userId } = await requireUser()
    const token = await getCalendarToken(userId)
    const url = new URL(request.url)
    const now = new Date()
    const defaultMin = new Date(now.getFullYear(), now.getMonth(), 1)
    defaultMin.setDate(defaultMin.getDate() - 7)
    const defaultMax = new Date(now.getFullYear(), now.getMonth() + 2, 0)
    defaultMax.setDate(defaultMax.getDate() + 7)

    const rawMin = url.searchParams.get("timeMin")
    const rawMax = url.searchParams.get("timeMax")
    const parsedMin = rawMin ? new Date(rawMin) : defaultMin
    const parsedMax = rawMax ? new Date(rawMax) : defaultMax
    const timeMin = Number.isNaN(parsedMin.getTime())
      ? defaultMin.toISOString()
      : parsedMin.toISOString()
    const timeMax = Number.isNaN(parsedMax.getTime())
      ? defaultMax.toISOString()
      : parsedMax.toISOString()

    const params = new URLSearchParams({
      timeMin,
      timeMax,
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
    })
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      }
    ).catch(() => {
      throw new HttpError(502, "Google Calendar did not respond.")
    })
    if (!res.ok) {
      const errBody = await res.json().catch(() => null)
      const detail =
        errBody?.error?.message ||
        "Unable to fetch calendar events. Verify Google Calendar API is enabled."
      throw new HttpError(502, detail)
    }
    const payload = (await res.json()) as { items?: CalendarEventItem[] }
    const events = (payload.items ?? [])
      .map((item) => ({
        id: item.id ?? "",
        title: item.summary?.trim() || "Untitled meeting",
        startAt: item.start?.dateTime ?? item.start?.date ?? null,
        endAt: item.end?.dateTime ?? item.end?.date ?? null,
        location: item.location ?? null,
        attendeesCount: item.attendees?.length ?? 0,
        meetUrl: extractMeetUrl(item),
      }))
      .filter((item) => item.id)
    return Response.json({ connected: true, events })
  } catch (e) {
    return jsonError(e)
  }
}

export async function DELETE() {
  try {
    const { userId } = await requireUser()
    const account = await prisma.account.findFirst({
      where: { userId, provider: "google" },
      select: { id: true, scope: true },
    })
    if (!account) return Response.json({ connected: false })
    const remaining = (account.scope || "")
      .split(" ")
      .filter((s) => s && s !== calendarScope)
    if (remaining.includes(driveScope)) {
      await prisma.account.update({
        where: { id: account.id },
        data: { scope: remaining.join(" ") },
      })
    } else {
      await prisma.account.update({
        where: { id: account.id },
        data: {
          scope: null,
          access_token: null,
          refresh_token: null,
          expires_at: null,
        },
      })
    }
    return Response.json({ connected: false })
  } catch (e) {
    return jsonError(e)
  }
}
