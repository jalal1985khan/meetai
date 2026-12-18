import { prisma } from "@/lib/db"
import { HttpError } from "@/lib/api"

export const hubspotScopes = [
  "crm.objects.deals.read",
  "crm.objects.deals.write",
  "oauth",
] as const

export function hubspotConfigured() {
  return !!(
    process.env.HUBSPOT_CLIENT_ID?.trim() &&
    process.env.HUBSPOT_CLIENT_SECRET?.trim()
  )
}

export function hubspotRedirectUri() {
  const base = (process.env.AUTH_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  )
  return `${base}/api/integrations/hubspot/callback`
}

export async function hubspotConnection(userId: string) {
  const configured = hubspotConfigured()
  const account = await prisma.account.findFirst({
    where: { userId, provider: "hubspot" },
    select: { id: true, refresh_token: true },
  })
  return {
    configured,
    connected: !!account?.refresh_token,
    canConnect: configured,
  }
}

export async function hubspotToken(userId: string) {
  if (!hubspotConfigured()) {
    throw new HttpError(
      503,
      "HubSpot is not configured. Set HUBSPOT_CLIENT_ID and HUBSPOT_CLIENT_SECRET."
    )
  }
  const account = await prisma.account.findFirst({
    where: { userId, provider: "hubspot" },
  })
  if (!account?.refresh_token) {
    throw new HttpError(409, "Connect HubSpot CRM in Integrations first.")
  }
  if (
    account.access_token &&
    (account.expires_at || 0) > Math.floor(Date.now() / 1000) + 60
  ) {
    return account.access_token
  }
  const res = await fetch("https://api.hubapi.com/oauth/v1/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    signal: AbortSignal.timeout(12000),
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: process.env.HUBSPOT_CLIENT_ID!.trim(),
      client_secret: process.env.HUBSPOT_CLIENT_SECRET!.trim(),
      refresh_token: account.refresh_token,
    }),
  }).catch(() => {
    throw new HttpError(502, "HubSpot did not respond. Please try again.")
  })
  if (!res.ok) {
    throw new HttpError(
      409,
      "Reconnect HubSpot CRM in Integrations to refresh authorization."
    )
  }
  const data = (await res.json()) as {
    access_token: string
    refresh_token?: string
    expires_in: number
  }
  await prisma.account.update({
    where: { id: account.id },
    data: {
      access_token: data.access_token,
      refresh_token: data.refresh_token ?? account.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + data.expires_in,
    },
  })
  return data.access_token
}

export async function pushMeetingToHubSpot(
  userId: string,
  meetingId: string,
  dealId?: string
) {
  const token = await hubspotToken(userId)
  const meeting = await prisma.meeting.findFirst({
    where: { id: meetingId, userId },
    select: {
      id: true,
      title: true,
      meetUrl: true,
      startedAt: true,
      createdAt: true,
      state: { select: { summary: true } },
      document: {
        select: {
          body: true,
          template: true,
          googleDocId: true,
          approvedAt: true,
        },
      },
    },
  })
  if (!meeting) throw new HttpError(404, "Meeting not found.")

  const summary =
    meeting.document?.body?.slice(0, 4000) ||
    meeting.state?.summary?.slice(0, 4000) ||
    "No meeting summary available yet."
  const docLine = meeting.document?.googleDocId
    ? `\nGoogle Doc: https://docs.google.com/document/d/${meeting.document.googleDocId}/edit`
    : ""
  const templateLine = meeting.document?.template
    ? `\nTemplate: ${meeting.document.template}`
    : ""
  const noteBody = `Meeting: ${meeting.title}\nLink: ${meeting.meetUrl}${templateLine}${docLine}\n\n${summary}`

  const associations = dealId
    ? [
        {
          to: { id: dealId },
          types: [
            {
              associationCategory: "HUBSPOT_DEFINED",
              associationTypeId: 214,
            },
          ],
        },
      ]
    : undefined

  const res = await fetch("https://api.hubapi.com/crm/v3/objects/notes", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      properties: {
        hs_timestamp: (meeting.startedAt ?? meeting.createdAt).toISOString(),
        hs_note_body: noteBody,
      },
      ...(associations ? { associations } : {}),
    }),
  }).catch(() => {
    throw new HttpError(502, "HubSpot did not respond. Please try again.")
  })

  if (!res.ok) {
    throw new HttpError(
      502,
      "HubSpot rejected the meeting note. Verify scopes and deal ID."
    )
  }
  const created = (await res.json()) as { id?: string }
  return { noteId: created.id ?? null }
}
