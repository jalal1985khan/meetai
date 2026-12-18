import { prisma } from "@/lib/db"

export const driveScope = "https://www.googleapis.com/auth/drive.file"
export const calendarScope =
  "https://www.googleapis.com/auth/calendar.events.readonly"
export const docsCookie = "ft-docs-consent"
export const calendarCookie = "ft-calendar-consent"

export async function docsConnection(userId: string) {
  const account = await prisma.account.findFirst({
    where: { userId, provider: "google" },
    select: {
      scope: true,
      refresh_token: true,
      user: { select: { autoGoogleDocs: true } },
    },
  })
  const connected = !!(
    account?.refresh_token && account.scope?.split(" ").includes(driveScope)
  )
  return {
    connected,
    canConnect: !!account,
    automatic: connected && !!account?.user.autoGoogleDocs,
  }
}

export async function calendarConnection(userId: string) {
  const account = await prisma.account.findFirst({
    where: { userId, provider: "google" },
    select: {
      scope: true,
      refresh_token: true,
    },
  })
  const connected = !!(
    account?.refresh_token && account.scope?.split(" ").includes(calendarScope)
  )
  return {
    connected,
    canConnect: !!account,
  }
}
