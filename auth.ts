import { cookies } from "next/headers"
import {
  calendarCookie,
  calendarScope,
  docsCookie,
  driveScope,
} from "@/lib/google-connection"
import NextAuth from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"

import { authConfig } from "@/auth.config"
import { prisma } from "@/lib/db"

const { auth: currentSession } = NextAuth(authConfig)
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  trustHost: true,
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true
      const jar = await cookies()
      const isDocs = jar.get(docsCookie)?.value === "connect"
      const isCalendar = jar.get(calendarCookie)?.value === "connect"
      if (!isDocs && !isCalendar) return true
      jar.delete(docsCookie)
      jar.delete(calendarCookie)
      const param = isCalendar ? "calendar" : "docs"
      const requiredScope = isCalendar ? calendarScope : driveScope
      const result = `/dashboard?view=integrations&${param}=`
      const id = (await currentSession())?.user?.id
      if (!id || profile?.sub !== account.providerAccountId)
        return result + "account"
      if (
        !account.scope?.split(" ").includes(requiredScope) ||
        !account.refresh_token ||
        !account.access_token
      )
        return result + "denied"
      const saved = await prisma.account.updateMany({
        where: {
          userId: id,
          provider: "google",
          providerAccountId: account.providerAccountId,
        },
        data: {
          scope: account.scope,
          access_token: account.access_token,
          expires_at: account.expires_at,
          refresh_token: account.refresh_token,
        },
      })
      return result + (saved.count ? "connected" : "account")
    },
  },
  events: {
    async signIn({ user, account, profile }) {
      if (
        account?.provider === "google" &&
        user.id &&
        profile?.sub === account.providerAccountId &&
        typeof profile.name === "string"
      ) {
        await prisma.user.updateMany({
          where: {
            id: user.id,
            accounts: {
              some: {
                provider: "google",
                providerAccountId: account.providerAccountId,
              },
            },
          },
          data: {
            name: profile.name,
            image:
              typeof profile.picture === "string" ? profile.picture : undefined,
          },
        })
      }
    },
    async linkAccount({ user, account }) {
      if (account.provider === "google" && user.id) {
        await prisma.user.update({
          where: { id: user.id },
          data: { googleSubject: account.providerAccountId },
        })
      }
    },
  },
})
