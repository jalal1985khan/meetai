import { createHash } from "node:crypto"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { HttpError } from "@/lib/api"
import { getMeeting } from "@/lib/meetings/service"
import { toMarkdown } from "@/lib/minutes"
import { driveScope, docsConnection } from "@/lib/google-connection"

const reconnect = () =>
  new HttpError(
    409,
    "Reconnect Google Docs in Integrations with the same Google account."
  )
const conflict = () =>
  new HttpError(
    409,
    "The minutes changed or are syncing. Reload before continuing."
  )
const hash = (body: string) => createHash("sha256").update(body).digest("hex")
const base = "https://docs.googleapis.com/v1/documents"
const fileId = z.string().regex(/^[a-zA-Z0-9_-]+$/)
const dataSchema = z.object({
  revisionId: z.string().min(1),
  tabs: z
    .array(
      z.object({
        childTabs: z.array(z.unknown()).optional(),
        documentTab: z.object({
          body: z.object({
            content: z.array(
              z.object({
                sectionBreak: z.unknown().optional(),
                paragraph: z
                  .object({
                    elements: z.array(
                      z.object({ textRun: z.object({ content: z.string() }) })
                    ),
                  })
                  .optional(),
              })
            ),
          }),
        }),
      })
    )
    .length(1),
})

async function request(url: string, init: RequestInit) {
  try {
    return await fetch(url, {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    })
  } catch {
    throw new HttpError(
      502,
      "Google Docs did not respond. Your local minutes are safe."
    )
  }
}
async function token(userId: string, force = false) {
  const account = await prisma.account.findFirst({
    where: { provider: "google", userId },
  })
  if (
    !account?.scope?.split(" ").includes(driveScope) ||
    !account.refresh_token
  )
    throw reconnect()
  if (
    !force &&
    account.access_token &&
    (account.expires_at || 0) > Date.now() / 1000 + 60
  )
    return account.access_token
  const res = await request("https://oauth2.googleapis.com/token", {
    method: "POST",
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
  })
  const result = await res.json().catch(() => null)
  const where = { id: account.id, userId, refresh_token: account.refresh_token }
  if (result?.error === "invalid_grant") {
    await prisma.account.updateMany({
      where,
      data: {
        access_token: null,
        refresh_token: null,
        expires_at: null,
        scope: null,
      },
    })
    throw reconnect()
  }
  if (!res.ok || !result?.access_token)
    throw new HttpError(
      502,
      "Google could not refresh access. Try reconnecting in Integrations."
    )
  const updated = await prisma.account.updateMany({
    where,
    data: {
      access_token: result.access_token,
      expires_at: Math.floor(Date.now() / 1000) + (result.expires_in || 3600),
      refresh_token: result.refresh_token || account.refresh_token,
    },
  })
  if (!updated.count) throw reconnect()
  return result.access_token as string
}
async function client(userId: string) {
  let access = await token(userId)
  return async (path: string, payload?: object) => {
    const send = () =>
      request(base + path, {
        method: payload ? "POST" : "GET",
        headers: {
          Authorization: "Bearer " + access,
          "Content-Type": "application/json",
        },
        body: payload ? JSON.stringify(payload) : undefined,
      })
    let res = await send()
    if (res.status === 401) {
      access = await token(userId, true)
      res = await send()
    }
    if (res.status === 401) throw reconnect()
    if (res.status === 403)
      throw new HttpError(
        403,
        "Check that the Google Docs API is enabled and reconnect Google Docs with file access."
      )
    if (res.status === 404)
      throw new HttpError(
        404,
        "The linked Google Doc is unavailable. Check the file and your Google account."
      )
    if (res.status === 400 && path.endsWith(":batchUpdate"))
      throw new HttpError(
        409,
        "Google could not apply this revision. Check for edits and import them first."
      )
    if (!res.ok)
      throw new HttpError(
        502,
        "Google Docs request failed. Retry from the meeting."
      )
    return res.json()
  }
}

export async function syncMinutes(
  userId: string,
  meetingId: string,
  version: number,
  action: "export" | "import",
  body?: string
) {
  const meeting = await getMeeting(userId, meetingId)
  const existing = meeting.document
  if (
    !["ready", "failed"].includes(meeting.status) ||
    existing?.approvedAt ||
    (existing?.version ?? 0) !== version
  )
    throw conflict()
  if (action === "import" && !existing?.googleDocId)
    throw new HttpError(409, "Create a Google Doc first.")
  const text = (body ?? existing?.body ?? toMarkdown(meeting)).trim()
  if (!text || text.length > 30000)
    throw new HttpError(400, "Minutes must contain 1 to 30,000 characters.")
  const call = await client(userId)
  const until = new Date(Date.now() + 120000)
  if (!existing) {
    const created = await prisma.meetingDocument.createMany({
      data: [{ meetingId, body: text, googleSyncUntil: until }],
      skipDuplicates: true,
    })
    if (!created.count) throw conflict()
  } else {
    const reserved = await prisma.meetingDocument.updateMany({
      where: {
        meetingId,
        version,
        approvedAt: null,
        OR: [
          { googleSyncUntil: null },
          { googleSyncUntil: { lt: new Date() } },
        ],
      },
      data: { googleSyncUntil: until },
    })
    if (!reserved.count) throw conflict()
  }
  const where = {
    meetingId,
    googleSyncUntil: until,
    approvedAt: null,
    version: version || 1,
  }
  try {
    let id = existing?.googleDocId
    if (!id) {
      id = fileId.parse(
        (await call("", { title: meeting.title + " — Meeting minutes" }))
          .documentId
      )
      const linked = await prisma.meetingDocument.updateMany({
        where,
        data: { googleDocId: id },
      })
      if (!linked.count) throw conflict()
    }
    const path = "/" + fileId.parse(id)
    const doc = dataSchema.safeParse(
      await call(
        path +
          "?includeTabsContent=true&suggestionsViewMode=PREVIEW_WITHOUT_SUGGESTIONS"
      )
    )
    if (!doc.success || doc.data.tabs[0].childTabs?.length)
      throw new HttpError(
        422,
        "Sync supports one Google Docs tab with text paragraphs only."
      )
    const { content } = doc.data.tabs[0].documentTab.body
    if (content.some((c) => !c.paragraph && !c.sectionBreak))
      throw new HttpError(422, "Sync supports text paragraphs only.")
    const remote = content
      .flatMap((c) => c.paragraph?.elements.map((e) => e.textRun.content) ?? [])
      .join("")
      .replace(/\n$/, "")
    const next = action === "import" ? remote.trim() : text
    if (!next || next.length > 30000)
      throw new HttpError(
        422,
        "Google Doc must contain 1 to 30,000 characters."
      )
    if (action === "export" && remote !== next) {
      if (hash(remote) !== (existing?.googleDocHash ?? hash("")))
        throw new HttpError(
          409,
          "Google Docs has newer edits. Import them before exporting again."
        )
      const requests: object[] = []
      if (remote)
        requests.push({
          deleteContentRange: {
            range: { startIndex: 1, endIndex: 1 + remote.length },
          },
        })
      requests.push({ insertText: { location: { index: 1 }, text: next } })
      await call(path + ":batchUpdate", {
        writeControl: { requiredRevisionId: doc.data.revisionId },
        requests,
      })
    }
    const saved = await prisma.meetingDocument.updateMany({
      where,
      data: {
        googleDocHash: hash(action === "import" ? remote : next),
        body: next,
        version: { increment: 1 },
        googleSyncUntil: null,
      },
    })
    if (!saved.count) throw conflict()
    return {
      url: "https://docs.google.com/document/d/" + id + "/edit",
      version: where.version + 1,
    }
  } finally {
    await prisma.meetingDocument.updateMany({
      where,
      data: { googleSyncUntil: null },
    })
  }
}

export async function autoExport(meetingId: string, userId: string) {
  try {
    if (!(await docsConnection(userId)).automatic) return
    if (
      await prisma.meetingDocument.findUnique({
        where: { meetingId },
        select: { meetingId: true },
      })
    )
      return
    await syncMinutes(userId, meetingId, 0, "export")
  } catch (e) {
    console.warn("Automatic Google Docs export failed", {
      meetingId,
      status: e instanceof HttpError ? e.status : 500,
    })
  }
}
