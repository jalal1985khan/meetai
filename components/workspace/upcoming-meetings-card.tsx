"use client"

import { useEffect, useState } from "react"
import {
  CalendarIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  UsersIcon,
  VideoIcon,
} from "lucide-react"
import { toast } from "sonner"
import { connectGoogleCalendar } from "@/app/actions/auth"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { api, type Props } from "./shared"

type UpcomingEvent = {
  id: string
  title: string
  startAt: string | null
  endAt: string | null
  location: string | null
  attendeesCount: number
  meetUrl: string | null
}

function formatWhen(startAt: string | null, endAt: string | null) {
  if (!startAt) return "Time TBD"
  if (/^\d{4}-\d{2}-\d{2}$/.test(startAt)) {
    const [y, m, d] = startAt.split("-").map(Number)
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    }) + " · All day"
  }
  const start = new Date(startAt)
  if (Number.isNaN(start.getTime())) return "Time TBD"
  const today = new Date()
  const tomorrow = new Date()
  tomorrow.setDate(today.getDate() + 1)
  const dayLabel =
    start.toDateString() === today.toDateString()
      ? "Today"
      : start.toDateString() === tomorrow.toDateString()
        ? "Tomorrow"
        : start.toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
          })
  const startText = start.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })
  const end = endAt ? new Date(endAt) : null
  const endText =
    end && !Number.isNaN(end.getTime())
      ? ` – ${end.toLocaleTimeString(undefined, {
          hour: "numeric",
          minute: "2-digit",
        })}`
      : ""
  return `${dayLabel} · ${startText}${endText}`
}

function detectPlatform(url: string | null) {
  if (!url) return null
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (host.includes("zoom.")) return "Zoom"
    if (host.includes("teams.")) return "Teams"
    if (host.includes("meet.google.")) return "Google Meet"
    return "Video"
  } catch {
    return null
  }
}

export function UpcomingMeetingsCard({ data }: { data: Props["data"] }) {
  const { connected, canConnect } = data.calendar
  const [events, setEvents] = useState<UpcomingEvent[]>([])
  const [loading, setLoading] = useState(connected)
  const [error, setError] = useState("")
  const [startingId, setStartingId] = useState<string | null>(null)

  useEffect(() => {
    if (!connected) return
    let cancelled = false
    const now = new Date()
    const max = new Date(now)
    max.setDate(max.getDate() + 30)
    const qs = new URLSearchParams({
      timeMin: now.toISOString(),
      timeMax: max.toISOString(),
    }).toString()
    fetch(`/api/account/google-calendar?${qs}`, { cache: "no-store" })
      .then(async (res) => {
        const payload = (await res.json().catch(() => null)) as {
          events?: UpcomingEvent[]
          error?: string
        } | null
        if (cancelled) return
        if (!res.ok) {
          setError(payload?.error || "Unable to load upcoming meetings.")
          return
        }
        setEvents((payload?.events ?? []).slice(0, 5))
      })
      .catch(() => {
        if (!cancelled) setError("Could not reach Google Calendar.")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [connected])

  async function joinAndListen(ev: UpcomingEvent) {
    if (!ev.meetUrl) return
    window.open(ev.meetUrl, "_blank", "noopener,noreferrer")
    setStartingId(ev.id)
    try {
      const { meeting } = await api("", {
        meetUrl: ev.meetUrl,
        sourceMode: "browser_capture",
        language: "auto",
      })
      if (ev.title && ev.title !== "Untitled meeting") {
        await fetch(`/api/meetings/${meeting.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: ev.title }),
        }).catch(() => null)
      }
      location.assign("/meetings/" + meeting.id)
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not start listening."
      )
      setStartingId(null)
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3">
        <div>
          <CardTitle>Upcoming Scheduled Meetings</CardTitle>
          <CardDescription>
            Synced from your Google Calendar
          </CardDescription>
        </div>
        <CardAction>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<a href="/dashboard?view=calendar" />}
            className="gap-1 text-xs"
          >
            <span>Open calendar</span>
            <ChevronRightIcon className="size-3.5" />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {!connected ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CalendarIcon className="size-4" />
              </span>
              <div>
                <p className="text-sm font-medium">
                  Connect Google Calendar to see upcoming calls
                </p>
                <p className="text-xs text-muted-foreground">
                  Join scheduled Meet, Zoom, or Teams meetings and start
                  transcribing in one click.
                </p>
              </div>
            </div>
            {canConnect ? (
              <form action={connectGoogleCalendar}>
                <Button size="sm" type="submit">
                  Connect Google Calendar
                </Button>
              </form>
            ) : (
              <Button
                size="sm"
                variant="outline"
                nativeButton={false}
                render={<a href="/dashboard?view=integrations" />}
              >
                Open Integrations
              </Button>
            )}
          </div>
        ) : loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 rounded-lg border p-3"
              >
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-8 w-28" />
              </div>
            ))}
          </div>
        ) : error ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
            {error}
          </p>
        ) : events.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No upcoming meetings scheduled in the next 30 days.
          </p>
        ) : (
          <div className="divide-y rounded-lg border">
            {events.map((ev) => {
              const platform = detectPlatform(ev.meetUrl)
              return (
                <div
                  key={ev.id}
                  className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {ev.title}
                      </span>
                      {platform && (
                        <Badge variant="secondary" className="gap-1 text-[11px]">
                          <VideoIcon className="size-3" />
                          {platform}
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span>{formatWhen(ev.startAt, ev.endAt)}</span>
                      {ev.attendeesCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <UsersIcon className="size-3" />
                          {ev.attendeesCount} attendee
                          {ev.attendeesCount === 1 ? "" : "s"}
                        </span>
                      )}
                    </div>
                  </div>
                  {ev.meetUrl && (
                    <Button
                      size="sm"
                      className="shrink-0 gap-1.5"
                      disabled={startingId === ev.id}
                      onClick={() => void joinAndListen(ev)}
                    >
                      <ExternalLinkIcon className="size-3.5" />
                      <span>
                        {startingId === ev.id ? "Starting…" : "Join & Listen"}
                      </span>
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
