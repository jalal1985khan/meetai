import { requireUser, jsonError } from "@/lib/api"
import { prisma } from "@/lib/db"

export async function DELETE() {
  try {
    const { userId } = await requireUser()
    await prisma.account.deleteMany({
      where: { userId, provider: "hubspot" },
    })
    return Response.json({ connected: false })
  } catch (e) {
    return jsonError(e)
  }
}
