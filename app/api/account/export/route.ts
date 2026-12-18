import { requireUser, jsonError } from "@/lib/api"
import { prisma } from "@/lib/db"
import { notePreferences } from "@/lib/note-preferences"

export async function GET() {
  try {
    const { userId } = await requireUser()
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        name: true,
        email: true,
        createdAt: true,
        meetings: {
          include: {
            participants: true,
            segments: { orderBy: { seq: "asc" }, include: { revisions: true } },
            state: true,
            decisions: true,
            actionItems: true,
            revisions: true,
            evidenceLinks: true,
            consentEvents: true,
            document: { omit: { deck: true } },
          },
        },
      },
    })
    return Response.json(
      { ...user, notes: await notePreferences(userId) },
      {
        headers: {
          "Content-Disposition":
            'attachment; filename="first-things-data.json"',
          "Cache-Control": "private, no-store",
        },
      }
    )
  } catch (error) {
    return jsonError(error)
  }
}
