import { z } from "zod"
import { HttpError, requireUser, jsonError } from "@/lib/api"
import { prisma } from "@/lib/db"

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireUser()
    const { id } = await ctx.params
    const parsed = z
      .object({
        segmentId: z.string().min(1),
        participantId: z.string().nullable(),
        name: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .regex(/^[^\r\n]+$/),
      })
      .safeParse(await req.json().catch(() => null))
    if (!parsed.success) throw new HttpError(400, "Enter a speaker name.")
    const { segmentId, participantId, name } = parsed.data
    await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM "Meeting" WHERE id=${id} AND "userId"=${userId} AND status IN ('ready','failed') FOR UPDATE`
      if (!locked.length)
        throw new HttpError(404, "Completed meeting not found.")
      const doc = await tx.meetingDocument.findUnique({
        where: { meetingId: id },
        select: { approvedAt: true },
      })
      if (doc?.approvedAt)
        throw new HttpError(409, "Reopen minutes before changing speakers.")
      const participant =
        (await tx.participant.findFirst({
          where: { meetingId: id, displayName: name },
        })) ??
        (await tx.participant.create({
          data: { meetingId: id, displayName: name, speakerLabel: name },
        }))
      const result = await tx.transcriptSegment.updateMany({
        where: { id: segmentId, meetingId: id, participantId },
        data: { participantId: participant.id },
      })
      if (!result.count)
        throw new HttpError(409, "Speaker changed. Reload the meeting.")
    })
    return Response.json({ updated: true })
  } catch (e) {
    return jsonError(e)
  }
}
