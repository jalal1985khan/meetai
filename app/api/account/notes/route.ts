import { z } from "zod"
import { requireUser, jsonError, HttpError } from "@/lib/api"
import { prisma } from "@/lib/db"
import { availableNotes } from "@/lib/note-preferences"

export async function PATCH(req: Request) {
  try {
    const { userId } = await requireUser()
    const input = z
      .object({ preference: z.enum(["live", "summary"]), enabled: z.boolean() })
      .safeParse(await req.json())
    if (!input.success) throw new HttpError(400, "Invalid preference.")
    const { preference, enabled } = input.data
    if (enabled && !availableNotes()[preference])
      throw new HttpError(409, "This feature is disabled on this server.")
    await prisma.auditEvent.create({
      data: {
        userId,
        actorId: userId,
        resourceType: "notePreference",
        resourceId: preference,
        action: enabled ? "notes.enabled" : "notes.disabled",
      },
    })
    return Response.json({ enabled })
  } catch (error) {
    return jsonError(error)
  }
}
