import { z } from "zod"
import { HttpError, jsonError, requireUser } from "@/lib/api"
import { prisma } from "@/lib/db"
import { buildDeck } from "@/lib/deck"

type Context = { params: Promise<{ id: string }> }
async function owned(context: Context) {
  const { userId } = await requireUser()
  const { id } = await context.params
  const meeting = await prisma.meeting.findFirst({
    where: { id, userId, status: { in: ["ready", "failed"] } },
    select: { document: true },
  })
  if (!meeting) throw new HttpError(404, "Completed meeting not found.")
  return { meetingId: id, doc: meeting.document }
}
export async function GET(_: Request, ctx: Context) {
  try {
    const { doc } = await owned(ctx)
    if (!doc?.deck) throw new HttpError(404, "Presentation unavailable.")
    return new Response(new Uint8Array(doc.deck), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": "attachment; filename=minutes.pptx",
        "Cache-Control": "private, no-store",
      },
    })
  } catch (e) {
    return jsonError(e)
  }
}
const schema = z.object({
  version: z.number().int().nonnegative(),
  action: z.enum(["save", "approve", "lock", "reopen"]),
  body: z.string().trim().min(1).max(30000),
  template: z.enum([
    "Editorial",
    "Boardroom",
    "Executive Summary Deck",
    "Technical Scope Proposal",
    "ROI & Business Case",
    "Quick Renewal",
    "Agency Retainer",
  ]),
})
export async function POST(req: Request, ctx: Context) {
  try {
    const { meetingId, doc } = await owned(ctx)
    const parsed = schema.safeParse(await req.json())
    if (!parsed.success)
      throw new HttpError(400, "Enter between 1 and 30,000 characters.")
    const { version, action, body, template } = parsed.data
    const conflict = new HttpError(
      409,
      "Document changed. Reload before continuing."
    )
    if (version !== (doc?.version ?? 0)) throw conflict
    if (action === "lock") {
      if (!doc?.approvedAt || doc.lockedAt || body !== doc.body) throw conflict
    } else if (action === "reopen" ? !doc?.approvedAt : doc?.approvedAt)
      throw conflict
    const data = {
      body: action === "reopen" && doc ? doc.body : body,
      approvedAt:
        action === "approve"
          ? new Date()
          : action === "lock"
            ? doc!.approvedAt
            : null,
      template: action === "lock" ? template : null,
      lockedAt: action === "lock" ? new Date() : null,
      deck: action === "lock" ? await buildDeck(body, template) : null,
    }
    if (doc) {
      const result = await prisma.meetingDocument.updateMany({
        where: { meetingId, version, OR:[{googleSyncUntil:null},{googleSyncUntil:{lt:new Date()}}] },
        data: { ...data, version: { increment: 1 } },
      })
      if (!result.count) throw conflict
    } else {
      const result = await prisma.meetingDocument.createMany({
        data: [{ meetingId, ...data }],
        skipDuplicates: true,
      })
      if (!result.count) throw conflict
    }
    return Response.json({ version: version + 1 })
  } catch (e) {
    return jsonError(e)
  }
}
