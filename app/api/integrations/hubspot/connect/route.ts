import { randomBytes } from "node:crypto"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { auth } from "@/auth"
import {
  hubspotConfigured,
  hubspotRedirectUri,
  hubspotScopes,
} from "@/lib/hubspot"

const HUBSPOT_STATE_COOKIE = "ft-hubspot-state"

export async function GET() {
  const session = await auth()
  const baseUrl = (process.env.AUTH_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  )
  if (!session?.user?.id) {
    return NextResponse.redirect(`${baseUrl}/?auth=required`)
  }
  if (!hubspotConfigured()) {
    return NextResponse.redirect(
      `${baseUrl}/dashboard?view=integrations&hubspot=unconfigured`
    )
  }
  const state = randomBytes(24).toString("hex")
  const jar = await cookies()
  jar.set(HUBSPOT_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.AUTH_URL?.startsWith("https://"),
    path: "/",
    maxAge: 600,
  })
  const params = new URLSearchParams({
    client_id: process.env.HUBSPOT_CLIENT_ID!.trim(),
    redirect_uri: hubspotRedirectUri(),
    scope: hubspotScopes.join(" "),
    state,
  })
  return NextResponse.redirect(
    `https://app.hubspot.com/oauth/authorize?${params.toString()}`
  )
}
