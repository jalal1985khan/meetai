import { z } from "zod"
import { HttpError, jsonError, requireUser } from "@/lib/api"
import { pushMeetingToHubSpot } from "@/lib/hubspot"

const bodySchema = z
  .object({
    dealId: z.string().regex(/^\d+$/).optional(),
  })
  .strict()
  .optional()

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireUser()
    const { id } = await ctx.params
    const parsed = bodySchema.safeParse(await req.json().catch(() => undefined))
    if (!parsed.success) {
      throw new HttpError(400, "Enter a valid numeric HubSpot deal ID.")
    }
    const result = await pushMeetingToHubSpot(userId, id, parsed.data?.dealId)
    return Response.json({ pushed: true, ...result })
  } catch (e) {
    return jsonError(e)
  }
}
