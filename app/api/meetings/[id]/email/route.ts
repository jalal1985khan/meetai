import { createHash } from "node:crypto"
import { z } from "zod"
import { HttpError, jsonError, requireUser } from "@/lib/api"
import { prisma } from "@/lib/db"

const requestSchema = z
  .object({
    recipient: z.email().max(254),
    version: z.number().int().positive(),
  })
  .strict()

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireUser()
    const { id } = await ctx.params
    const parsed = requestSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success)
      throw new HttpError(400, "Enter one valid email address.")
    const { recipient, version } = parsed.data
    const doc = await prisma.meetingDocument.findFirst({
      where: {
        meetingId: id,
        meeting: { userId, status: { in: ["ready", "failed"] } },
      },
    })
    if (!doc) throw new HttpError(404, "Document unavailable.")
    if (
      doc.version !== version ||
      !doc.approvedAt ||
      !doc.lockedAt ||
      !doc.deck
    )
      throw new HttpError(409, "Reload and confirm the approved presentation.")
    const key = process.env.RESEND_API_KEY?.trim()
    const from = process.env.MEETING_EMAIL_FROM?.trim()
    if (!key || !from)
      throw new HttpError(
        503,
        "Email delivery is not configured. Download the presentation or use device sharing."
      )
    const day = new Date().toISOString().slice(0, 10)
    const hash = createHash("sha256")
      .update(JSON.stringify([id, version, recipient.toLowerCase(), day]))
      .digest("hex")
    await prisma.$transaction(async (tx) => {
      for (const [key, max] of [
        ["mail:" + day, 100],
        ["mail:" + userId + ":" + day, 10],
        ["delivery:" + hash, 1],
      ] as const) {
        const row = await tx.aiBudget.upsert({
          where: { key },
          create: { key, used: 1 },
          update: { used: { increment: 1 } },
        })
        if (row.used > max)
          throw new HttpError(
            429,
            max === 1
              ? "This version was already requested for this recipient today."
              : "Daily email limit reached."
          )
      }
    })
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": hash,
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject: "Approved meeting presentation",
        text: "The approved presentation is attached.",
        attachments: [
          {
            filename: "minutes.pptx",
            content: Buffer.from(doc.deck).toString("base64"),
          },
        ],
      }),
    })
    if (!response.ok) {
      await prisma.aiBudget.deleteMany({ where: { key: "delivery:" + hash } })
      throw new HttpError(
        502,
        "The mail service rejected delivery. Verify the sender and recipient."
      )
    }
    return Response.json({ accepted: true })
  } catch (e) {
    return jsonError(e)
  }
}
