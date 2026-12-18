import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/db"
import { hubspotConfigured, hubspotRedirectUri } from "@/lib/hubspot"

const HUBSPOT_STATE_COOKIE = "ft-hubspot-state"

export async function GET(request: Request) {
  const baseUrl = (process.env.AUTH_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  )
  const integrationsUrl = `${baseUrl}/dashboard?view=integrations`
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.redirect(`${baseUrl}/?auth=required`)
  }
  if (!hubspotConfigured()) {
    return NextResponse.redirect(`${integrationsUrl}&hubspot=unconfigured`)
  }

  const url = new URL(request.url)
  const code = url.searchParams.get("code")
  const state = url.searchParams.get("state")
  const error = url.searchParams.get("error")
  const jar = await cookies()
  const savedState = jar.get(HUBSPOT_STATE_COOKIE)?.value
  jar.delete(HUBSPOT_STATE_COOKIE)

  if (error || !code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(`${integrationsUrl}&hubspot=denied`)
  }

  const tokenRes = await fetch("https://api.hubapi.com/oauth/v1/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    signal: AbortSignal.timeout(12000),
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: process.env.HUBSPOT_CLIENT_ID!.trim(),
      client_secret: process.env.HUBSPOT_CLIENT_SECRET!.trim(),
      redirect_uri: hubspotRedirectUri(),
      code,
    }),
  }).catch(() => null)

  if (!tokenRes?.ok) {
    return NextResponse.redirect(`${integrationsUrl}&hubspot=error`)
  }

  const tokens = (await tokenRes.json()) as {
    access_token: string
    refresh_token: string
    expires_in: number
  }
  const infoRes = await fetch(
    `https://api.hubapi.com/oauth/v1/access-tokens/${encodeURIComponent(
      tokens.access_token
    )}`,
    { signal: AbortSignal.timeout(8000) }
  ).catch(() => null)
  const info = infoRes?.ok
    ? ((await infoRes.json()) as { hub_id?: number; scopes?: string[] })
    : null
  const providerAccountId = info?.hub_id
    ? String(info.hub_id)
    : session.user.id

  await prisma.account.upsert({
    where: {
      provider_providerAccountId: {
        provider: "hubspot",
        providerAccountId,
      },
    },
    create: {
      userId: session.user.id,
      type: "oauth",
      provider: "hubspot",
      providerAccountId,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + tokens.expires_in,
      scope: info?.scopes?.join(" ") ?? null,
    },
    update: {
      userId: session.user.id,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + tokens.expires_in,
      scope: info?.scopes?.join(" ") ?? null,
    },
  })

  return NextResponse.redirect(`${integrationsUrl}&hubspot=connected`)
}
