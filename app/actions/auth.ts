"use server"

import { auth, signIn, signOut } from "@/auth"

import { cookies } from "next/headers"
import {
  calendarCookie,
  calendarScope,
  docsCookie,
  driveScope,
} from "@/lib/google-connection"
import { prisma } from "@/lib/db"

async function connectGoogleScope(kind: "docs" | "calendar") {
  const id = (await auth())?.user?.id
  if (!id) throw Error("Sign in first.")
  const account = await prisma.account.findFirst({
    where: { userId: id, provider: "google" },
    select: { providerAccountId: true, scope: true },
  })
  if (!account) throw Error("Sign in with Google first.")
  const existingScopes = (account.scope || "").split(" ").filter(Boolean)
  const scopes = new Set(["openid", "email", "profile"])
  if (kind === "docs" || existingScopes.includes(driveScope)) {
    scopes.add(driveScope)
  }
  if (kind === "calendar" || existingScopes.includes(calendarScope)) {
    scopes.add(calendarScope)
  }
  const jar = await cookies()
  jar.delete(kind === "docs" ? calendarCookie : docsCookie)
  jar.set(kind === "docs" ? docsCookie : calendarCookie, "connect", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.AUTH_URL?.startsWith("https://"),
    path: "/",
    maxAge: 600,
  })
  await signIn(
    "google",
    { redirectTo: "/dashboard?view=integrations" },
    {
      scope: [...scopes].join(" "),
      access_type: "offline",
      prompt: "consent",
      login_hint: account.providerAccountId,
    }
  )
}

export async function connectGoogleDocs() {
  await connectGoogleScope("docs")
}

export async function connectGoogleCalendar() {
  await connectGoogleScope("calendar")
}

export async function signInWithGoogle() {
  const jar = await cookies()
  jar.delete(docsCookie)
  jar.delete(calendarCookie)
  await signIn("google", { redirectTo: "/dashboard" })
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" })
}

export async function signInWithMicrosoft() {
  await signIn("microsoft-entra-id", { redirectTo: "/dashboard" })
}
