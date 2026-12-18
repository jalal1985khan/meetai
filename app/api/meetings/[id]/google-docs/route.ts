import { z } from "zod"
import { HttpError, requireUser, jsonError } from "@/lib/api"
import { syncMinutes } from "@/lib/google-docs"

const schema = z
  .object({
    action: z.enum(["import", "export"]),
    body: z.string().trim().min(1).max(30000).optional(),
    version: z.number().int().nonnegative(),
  })
  .strict()
export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireUser()
    const { id } = await ctx.params
    const input = schema.safeParse(await req.json().catch(() => null))
    if (!input.success)
      throw new HttpError(400, "Check the draft and try again.")
    const { version, body, action } = input.data
    return Response.json(await syncMinutes(userId, id, version, action, body))
  } catch (e) {
    return jsonError(e)
  }
}
