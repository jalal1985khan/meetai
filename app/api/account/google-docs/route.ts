import { requireUser, HttpError, jsonError } from "@/lib/api"
import { calendarScope, docsConnection } from "@/lib/google-connection"
import { prisma } from "@/lib/db"
export async function PATCH(request: Request) {
  try {
    const { userId } = await requireUser()
    const body = await request.json().catch(() => null)
    if (typeof body?.automatic !== "boolean")
      throw new HttpError(400, "Choose an export preference.")
    if (body.automatic && !(await docsConnection(userId)).connected)
      throw new HttpError(409, "Connect Google Docs first.")
    await prisma.user.update({
      where: { id: userId },
      data: { autoGoogleDocs: body.automatic },
    })
    return Response.json({ automatic: body.automatic })
  } catch (e) {
    return jsonError(e)
  }
}
export async function DELETE() {
  try {
    const { userId } = await requireUser()
    const account = await prisma.account.findFirst({
      where: { userId, provider: "google" },
      select: { id: true, scope: true },
    })
    const remaining = (account?.scope || "")
      .split(" ")
      .filter((s) => s && s !== "https://www.googleapis.com/auth/drive.file")
    const keepCalendar = remaining.includes(calendarScope)
    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { autoGoogleDocs: false },
      }),
      ...(account
        ? [
            prisma.account.update({
              where: { id: account.id },
              data: keepCalendar
                ? { scope: remaining.join(" ") }
                : {
                    scope: null,
                    access_token: null,
                    refresh_token: null,
                    expires_at: null,
                  },
            }),
          ]
        : []),
    ])
    return Response.json({ connected: false })
  } catch (e) {
    return jsonError(e)
  }
}
