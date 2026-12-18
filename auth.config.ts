import type { NextAuthConfig } from "next-auth"
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id"
import { isMicrosoftAuthConfigured } from "@/lib/auth-config"
import Google from "next-auth/providers/google"

const protectedPrefixes = [
  "/dashboard",
  "/onboarding",
  "/meetings",
  "/settings",
  "/search",
]

export const authConfig = {
  trustHost: true,
  providers: [
    ...(isMicrosoftAuthConfigured()
      ? [
          MicrosoftEntraID({
            clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
            clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
            issuer:
              process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER ||
              "https://login.microsoftonline.com/organizations/v2.0",
          }),
        ]
      : []),
    Google({
      checks: ["pkce", "state"],
      clientId: process.env.AUTH_GOOGLE_ID ?? process.env.GOOGLE_CLIENT_ID,
      clientSecret:
        process.env.AUTH_GOOGLE_SECRET ?? process.env.GOOGLE_CLIENT_SECRET,
      authorization: {
        params: {
          access_type: "offline",
          prompt: "consent",
          scope: "openid email profile",
        },
      },
    }),
  ],
  pages: {
    signIn: "/",
    error: "/",
  },
  session: { strategy: "jwt" },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = Boolean(auth?.user)
      const isProtected = protectedPrefixes.some((prefix) =>
        nextUrl.pathname.startsWith(prefix)
      )
      if (isProtected && !isLoggedIn) {
        return false
      }
      return true
    },
    async jwt({ token, account, user }) {
      if (user?.id) {
        token.id = user.id
      }
      if (account?.provider === "google") {
        token.googleSubject = account.providerAccountId
      }
      return token
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string
      }
      return session
    },
  },
} satisfies NextAuthConfig
