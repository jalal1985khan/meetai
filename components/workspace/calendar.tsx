"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  ExternalLinkIcon,
  MapPinIcon,
  MicIcon,
  RefreshCwIcon,
  UsersIcon,
  VideoIcon,
} from "lucide-react"
import { toast } from "sonner"
import { connectGoogleCalendar } from "@/app/actions/auth"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { api, type Props } from "./shared"

type CalendarEvent = {
  id: string
  title: string
  startAt: string | null
  endAt: string | null
  location: string | null
  attendeesCount: number
  meetUrl: string | null
}

type ViewMode = "month" | "week" | "day"

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const
const HOURS = Array.from({ length: 24 }, (_, i) => i)
const HOUR_HEIGHT = 48

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function dayKey(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function parseEventDate(iso: string | null) {
  if (!iso) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split("-").map(Number)
    return new Date(y, m - 1, d)
  }
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : date
}

function isAllDay(ev: CalendarEvent) {
  return !!ev.startAt && /^\d{4}-\d{2}-\d{2}$/.test(ev.startAt)
}

function formatHour(hour: number) {
  if (hour === 0) return ""
  if (hour < 12) return `${hour} AM`
  if (hour === 12) return "12 PM"
  return `${hour - 12} PM`
}

function formatTimeShort(iso: string | null) {
  if (!iso) return ""
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "All day"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })
}

function formatTimeRange(ev: CalendarEvent) {
  if (!ev.startAt) return "Time TBD"
  if (isAllDay(ev)) return "All day"
  const start = parseEventDate(ev.startAt)
  if (!start) return "Time TBD"
  const startText = start.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })
  const end = parseEventDate(ev.endAt)
  if (!end) return startText
  const endText = end.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })
  return `${startText} – ${endText}`
}

function detectPlatformLabel(url: string | null) {
  if (!url) return null
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (host.includes("zoom.")) return "Zoom"
    if (host.includes("teams.")) return "Teams"
    if (host.includes("meet.google.")) return "Google Meet"
    return "Video Link"
  } catch {
    return null
  }
}

function startOfWeek(date: Date) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  next.setDate(next.getDate() - next.getDay())
  return next
}

function getMonthGrid(anchor: Date) {
  const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const gridStart = startOfWeek(firstOfMonth)
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart)
    d.setDate(gridStart.getDate() + i)
    return d
  })
}

function getWeekDays(anchor: Date) {
  const start = startOfWeek(anchor)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
}

export function CalendarView({ data, q }: Props) {
  const { connected, canConnect } = data.calendar
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(connected)
  const [error, setError] = useState("")
  const [view, setView] = useState<ViewMode>("month")
  const [anchor, setAnchor] = useState(() => new Date())
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
  const [startingId, setStartingId] = useState<string | null>(null)

  const today = useMemo(() => new Date(), [])

  const monthDays = useMemo(() => getMonthGrid(anchor), [anchor])
  const weekDays = useMemo(() => getWeekDays(anchor), [anchor])
  const activeDays = view === "day" ? [anchor] : weekDays

  const rangeBounds = useMemo(() => {
    const first =
      view === "month" ? monthDays[0] : view === "week" ? weekDays[0] : anchor
    const last =
      view === "month"
        ? monthDays[monthDays.length - 1]
        : view === "week"
          ? weekDays[6]
          : anchor
    const min = new Date(first.getFullYear(), first.getMonth(), first.getDate())
    const max = new Date(
      last.getFullYear(),
      last.getMonth(),
      last.getDate(),
      23,
      59,
      59,
      999
    )
    return { timeMin: min.toISOString(), timeMax: max.toISOString() }
  }, [anchor, monthDays, view, weekDays])

  const loadEvents = useCallback(async () => {
    if (!connected) return
    setLoading(true)
    setError("")
    try {
      const qs = new URLSearchParams(rangeBounds).toString()
      const res = await fetch(`/api/account/google-calendar?${qs}`, {
        cache: "no-store",
      })
      const payload = (await res.json().catch(() => null)) as {
        events?: CalendarEvent[]
        error?: string
      } | null
      if (!res.ok) {
        setError(
          payload?.error ||
            "Unable to fetch Google Calendar events. Verify the Calendar API is enabled."
        )
        return
      }
      setEvents(payload?.events ?? [])
    } catch {
      setError("Could not reach Google Calendar.")
    } finally {
      setLoading(false)
    }
  }, [connected, rangeBounds])

  useEffect(() => {
    if (!connected) return
    let cancelled = false
    const qs = new URLSearchParams(rangeBounds).toString()
    fetch(`/api/account/google-calendar?${qs}`, { cache: "no-store" })
      .then(async (res) => {
        const payload = (await res.json().catch(() => null)) as {
          events?: CalendarEvent[]
          error?: string
        } | null
        if (cancelled) return
        if (!res.ok) {
          setError(
            payload?.error ||
              "Unable to fetch Google Calendar events. Verify the Calendar API is enabled."
          )
          return
        }
        setEvents(payload?.events ?? [])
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
  }, [connected, rangeBounds])

  const filteredEvents = useMemo(() => {
    if (!q) return events
    return events.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        (ev.location ?? "").toLowerCase().includes(q)
    )
  }, [events, q])

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const ev of filteredEvents) {
      const d = parseEventDate(ev.startAt)
      if (!d) continue
      const key = dayKey(d)
      const list = map.get(key) ?? []
      list.push(ev)
      map.set(key, list)
    }
    return map
  }, [filteredEvents])

  const headerTitle = useMemo(() => {
    if (view === "month") {
      return anchor.toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      })
    }
    if (view === "day") {
      return anchor.toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    }
    const first = weekDays[0]
    const last = weekDays[6]
    if (first.getMonth() === last.getMonth()) {
      return `${first.toLocaleDateString(undefined, {
        month: "long",
      })} ${first.getFullYear()}`
    }
    return `${first.toLocaleDateString(undefined, {
      month: "short",
    })} – ${last.toLocaleDateString(undefined, {
      month: "short",
      year: "numeric",
    })}`
  }, [anchor, view, weekDays])

  function navigate(dir: -1 | 1) {
    setAnchor((prev) => {
      const next = new Date(prev)
      if (view === "month") {
        next.setDate(1)
        next.setMonth(next.getMonth() + dir)
      } else if (view === "week") {
        next.setDate(next.getDate() + dir * 7)
      } else {
        next.setDate(next.getDate() + dir)
      }
      return next
    })
  }

  async function startListening(ev: CalendarEvent, openMeetingTab = false) {
    if (!ev.meetUrl) return
    if (openMeetingTab) {
      window.open(ev.meetUrl, "_blank", "noopener,noreferrer")
    }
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

  if (!connected) {
    return (
      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CalendarIcon className="size-5" />
          </div>
          <CardTitle>Connect Google Calendar</CardTitle>
          <CardDescription>
            View all your events in a Google Calendar-style Month, Week, and Day
            schedule and start transcribing calls with one click.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          {canConnect ? (
            <form action={connectGoogleCalendar}>
              <Button type="submit" className="gap-2">
                <CalendarIcon className="size-4" />
                <span>Connect Google Calendar</span>
              </Button>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">
              Sign in with Google to connect your calendar.
            </p>
          )}
          <Button
            variant="outline"
            nativeButton={false}
            render={<a href="/dashboard?view=integrations" />}
          >
            Open Integrations
          </Button>
        </CardContent>
      </Card>
    )
  }

  const nowMinutes = today.getHours() * 60 + today.getMinutes()
  const nowTop = (nowMinutes / 60) * HOUR_HEIGHT

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertTitle>Calendar sync issue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="overflow-hidden rounded-xl border bg-card">
        {/* Google Calendar-style Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAnchor(new Date())}
          >
            Today
          </Button>
          <div className="flex items-center">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full"
              aria-label="Previous"
              onClick={() => navigate(-1)}
            >
              <ChevronLeftIcon className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full"
              aria-label="Next"
              onClick={() => navigate(1)}
            >
              <ChevronRightIcon className="size-4" />
            </Button>
          </div>
          <h2 className="mr-auto text-lg font-medium tracking-tight sm:text-xl">
            {headerTitle}
          </h2>
          {!loading && !error && (
            <Badge variant="outline" className="hidden text-xs sm:inline-flex">
              {filteredEvents.length} event
              {filteredEvents.length === 1 ? "" : "s"}
            </Badge>
          )}
          <Tabs
            value={view}
            onValueChange={(v) => setView(v as ViewMode)}
            className="gap-0"
          >
            <TabsList>
              <TabsTrigger value="day">Day</TabsTrigger>
              <TabsTrigger value="week">Week</TabsTrigger>
              <TabsTrigger value="month">Month</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            aria-label="Refresh events"
            disabled={loading}
            onClick={() => void loadEvents()}
          >
            <RefreshCwIcon
              className={loading ? "size-4 animate-spin" : "size-4"}
            />
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-7 gap-px bg-border">
            {Array.from({ length: 35 }).map((_, i) => (
              <div key={i} className="min-h-24 bg-card p-2">
                <Skeleton className="mb-2 h-4 w-6 rounded-full" />
                {i % 4 === 0 && <Skeleton className="h-4 w-full rounded" />}
              </div>
            ))}
          </div>
        ) : view === "month" ? (
          /* Month Grid View */
          <div>
            <div className="grid grid-cols-7 border-b">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="border-r py-2 text-center text-[11px] font-medium tracking-wide text-muted-foreground last:border-r-0"
                >
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthDays.map((date, idx) => {
                const inMonth = date.getMonth() === anchor.getMonth()
                const isToday = isSameDay(date, today)
                const dayEvents = eventsByDay.get(dayKey(date)) ?? []
                const visible = dayEvents.slice(0, 3)
                const overflow = dayEvents.length - visible.length
                return (
                  <div
                    key={idx}
                    className={cn(
                      "min-h-[108px] border-r border-b p-1.5 transition-colors last:border-r-0 nth-[7n]:border-r-0",
                      !inMonth && "bg-muted/25 text-muted-foreground"
                    )}
                  >
                    <div className="mb-1 flex justify-center">
                      <button
                        type="button"
                        onClick={() => {
                          setAnchor(date)
                          setView("day")
                        }}
                        className={cn(
                          "flex size-6 items-center justify-center rounded-full text-xs font-medium transition-colors hover:bg-muted",
                          isToday &&
                            "bg-primary text-primary-foreground hover:bg-primary/90"
                        )}
                      >
                        {date.getDate()}
                      </button>
                    </div>
                    <div className="space-y-0.5">
                      {visible.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          className={cn(
                            "flex w-full items-center gap-1 truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium transition-colors",
                            isAllDay(ev)
                              ? "bg-primary text-primary-foreground hover:bg-primary/90"
                              : "bg-accent text-accent-foreground hover:bg-accent/80"
                          )}
                        >
                          {!isAllDay(ev) && (
                            <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                          )}
                          <span className="truncate">
                            {!isAllDay(ev) && (
                              <span className="mr-1 font-normal opacity-75">
                                {formatTimeShort(ev.startAt)}
                              </span>
                            )}
                            {ev.title}
                          </span>
                        </button>
                      ))}
                      {overflow > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setAnchor(date)
                            setView("day")
                          }}
                          className="w-full rounded px-1.5 py-0.5 text-left text-[11px] font-semibold text-muted-foreground hover:bg-muted"
                        >
                          +{overflow} more
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          /* Week / Day Time Grid View */
          <div className="overflow-x-auto">
            <div className={cn(view === "week" && "min-w-[720px]")}>
              {/* Day Headers */}
              <div className="flex border-b">
                <div className="w-16 shrink-0 border-r" />
                <div
                  className={cn(
                    "grid flex-1",
                    view === "week" ? "grid-cols-7" : "grid-cols-1"
                  )}
                >
                  {activeDays.map((date) => {
                    const isToday = isSameDay(date, today)
                    const allDayEvents = (
                      eventsByDay.get(dayKey(date)) ?? []
                    ).filter(isAllDay)
                    return (
                      <div
                        key={dayKey(date)}
                        className="border-r px-2 py-2 text-center last:border-r-0"
                      >
                        <div className="text-[11px] font-medium tracking-wide text-muted-foreground">
                          {WEEKDAYS[date.getDay()]}
                        </div>
                        <div className="mt-1 flex justify-center">
                          <span
                            className={cn(
                              "flex size-9 items-center justify-center rounded-full text-lg font-medium",
                              isToday && "bg-primary text-primary-foreground"
                            )}
                          >
                            {date.getDate()}
                          </span>
                        </div>
                        {allDayEvents.length > 0 && (
                          <div className="mt-1.5 space-y-0.5">
                            {allDayEvents.map((ev) => (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => setSelectedEvent(ev)}
                                className="w-full truncate rounded bg-primary px-1.5 py-0.5 text-left text-[11px] font-medium text-primary-foreground"
                              >
                                {ev.title}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Scrollable 24-Hour Time Grid */}
              <div className="max-h-[600px] overflow-y-auto">
                <div
                  className="relative flex"
                  style={{ height: HOURS.length * HOUR_HEIGHT }}
                >
                  {/* Hour Labels Gutter */}
                  <div className="w-16 shrink-0 border-r">
                    {HOURS.map((hour) => (
                      <div
                        key={hour}
                        style={{ height: HOUR_HEIGHT }}
                        className="relative pr-2 text-right text-[10px] text-muted-foreground"
                      >
                        <span className="-top-2 relative">
                          {formatHour(hour)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Day Columns */}
                  <div
                    className={cn(
                      "grid flex-1",
                      view === "week" ? "grid-cols-7" : "grid-cols-1"
                    )}
                  >
                    {activeDays.map((date) => {
                      const isToday = isSameDay(date, today)
                      const timedEvents = (
                        eventsByDay.get(dayKey(date)) ?? []
                      ).filter((ev) => !isAllDay(ev))
                      return (
                        <div
                          key={dayKey(date)}
                          className="relative border-r last:border-r-0"
                        >
                          {HOURS.map((hour) => (
                            <div
                              key={hour}
                              style={{ height: HOUR_HEIGHT }}
                              className="border-b border-border/60"
                            />
                          ))}

                          {isToday && (
                            <div
                              className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                              style={{ top: nowTop }}
                            >
                              <span className="-ml-1.5 size-2.5 rounded-full bg-destructive" />
                              <span className="h-[2px] flex-1 bg-destructive" />
                            </div>
                          )}

                          {timedEvents.map((ev) => {
                            const start = parseEventDate(ev.startAt)
                            if (!start) return null
                            const end = parseEventDate(ev.endAt)
                            const startMin =
                              start.getHours() * 60 + start.getMinutes()
                            const durationMin = end
                              ? Math.max(
                                  30,
                                  Math.round(
                                    (end.getTime() - start.getTime()) / 60000
                                  )
                                )
                              : 45
                            const top = (startMin / 60) * HOUR_HEIGHT
                            const height = Math.max(
                              24,
                              (durationMin / 60) * HOUR_HEIGHT
                            )
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => setSelectedEvent(ev)}
                                style={{ top, height }}
                                className="absolute inset-x-1 z-20 flex flex-col overflow-hidden rounded-md border border-primary/30 bg-accent px-2 py-1 text-left text-accent-foreground shadow-xs transition-colors hover:bg-accent/80"
                              >
                                <span className="truncate text-[11px] font-semibold leading-tight">
                                  {ev.title}
                                </span>
                                <span className="truncate text-[10px] opacity-80">
                                  {formatTimeRange(ev)}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Event Details Dialog */}
      <Dialog
        open={!!selectedEvent}
        onOpenChange={(open) => {
          if (!open) setSelectedEvent(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          {selectedEvent && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <DialogTitle>{selectedEvent.title}</DialogTitle>
                  {detectPlatformLabel(selectedEvent.meetUrl) && (
                    <Badge variant="secondary" className="gap-1">
                      <VideoIcon className="size-3" />
                      {detectPlatformLabel(selectedEvent.meetUrl)}
                    </Badge>
                  )}
                </div>
                <DialogDescription className="flex items-center gap-1.5 pt-1">
                  <ClockIcon className="size-3.5" />
                  <span>
                    {parseEventDate(selectedEvent.startAt)?.toLocaleDateString(
                      undefined,
                      { weekday: "long", month: "long", day: "numeric" }
                    )}{" "}
                    · {formatTimeRange(selectedEvent)}
                  </span>
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 text-sm text-muted-foreground">
                {selectedEvent.location && (
                  <p className="flex items-center gap-2">
                    <MapPinIcon className="size-4 shrink-0" />
                    <span className="break-words">
                      {selectedEvent.location}
                    </span>
                  </p>
                )}
                {selectedEvent.attendeesCount > 0 && (
                  <p className="flex items-center gap-2">
                    <UsersIcon className="size-4 shrink-0" />
                    <span>
                      {selectedEvent.attendeesCount} attendee
                      {selectedEvent.attendeesCount === 1 ? "" : "s"}
                    </span>
                  </p>
                )}
              </div>
              <DialogFooter className="gap-2 sm:justify-end">
                {selectedEvent.meetUrl && (
                  <>
                    <Button
                      variant="outline"
                      disabled={startingId === selectedEvent.id}
                      onClick={() => void startListening(selectedEvent, false)}
                      className="gap-1.5"
                    >
                      <MicIcon className="size-4" />
                      <span>Start Listening</span>
                    </Button>
                    <Button
                      className="gap-1.5"
                      disabled={startingId === selectedEvent.id}
                      onClick={() => void startListening(selectedEvent, true)}
                    >
                      <ExternalLinkIcon className="size-4" />
                      <span>
                        {startingId === selectedEvent.id
                          ? "Starting…"
                          : "Join & Listen"}
                      </span>
                    </Button>
                  </>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
