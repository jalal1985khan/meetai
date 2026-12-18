"use client"
import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  DownloadIcon,
  MoreHorizontalIcon,
  PlusIcon,
  SendIcon,
} from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import { stages } from "./catalog"
import { UpcomingMeetingsCard } from "./upcoming-meetings-card"
import {
  Action,
  Icon,
  WORKSPACE_SYNC_EVENT,
  emitWorkspaceSync,
  filterRowsByRange,
  read,
  save,
  useLocal,
  type Props,
} from "./shared"

const pipeline = [
  ["Raw Transcript", "Multi-Speaker"],
  ["Call Finish", "MOM & Summary"],
  ["Manual Review", "Google Doc Draft"],
  ["Template", "Lock & Approve"],
  ["Canvas Build", "PPT Design"],
  ["Saved Output", "Download / Email"],
]

const platforms = ["Google Meet", "Zoom", "Microsoft Teams"] as const
const listenerModes = ["Auto-MOM", "Transcript Only", "Paused"] as const
const DEFAULT_LISTENER_MODES: string[] = [
  "Auto-MOM",
  "Auto-MOM",
  "Transcript Only",
]

type CopilotMessage = {
  from: "user" | "assistant"
  text: string
  href?: string
  label?: string
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`
}

function buildCopilotGreeting(
  rows: Props["data"]["rows"],
  summaryEnabled: boolean
): CopilotMessage[] {
  const latest = rows[0]
  const lead = latest
    ? `You have ${rows.length} meeting${rows.length === 1 ? "" : "s"} in your workspace. Latest call "${latest.title}" is in ${latest.stage}.`
    : "Hi! Share a meeting link or upload a recording to extract transcripts, MOM, and slides."
  const summaryNote = summaryEnabled
    ? "Auto-MOM is active."
    : "Auto-MOM is currently off."
  return [
    {
      from: "assistant",
      text: `${lead} ${summaryNote} Ask me about decisions, action items, transcripts, or slide readiness.`,
    },
  ]
}

const capturedChartConfig = {
  calls: { label: "Meetings", color: "var(--primary)" },
} satisfies ChartConfig

const minutesChartConfig = {
  minutes: { label: "Minutes", color: "var(--primary)" },
} satisfies ChartConfig

const activityChartConfig = {
  thisWeek: { label: "This week", color: "var(--primary)" },
  average: { label: "Average", color: "var(--muted-foreground)" },
} satisfies ChartConfig

const stageDotClass = (stage: string) => {
  if (stage === "PPT Saved") return "bg-emerald-500"
  if (stage === "In progress" || stage === "Pending") return "bg-sky-500"
  return "bg-amber-500"
}

export function Dashboard({ data, q, range }: Props) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [filter, setFilter] = useState("All")
  const [localQuery, setLocalQuery] = useState("")
  const [page, setPage] = useState(0)
  const [autoSummary, setAutoSummary] = useState(!!data.prefs.summary)
  const [savingSummary, setSavingSummary] = useState(false)
  const [modes, setModes] = useState<string[]>(DEFAULT_LISTENER_MODES)
  const [openListener, setOpenListener] = useState<number | null>(null)
  const [chatInput, setChatInput] = useState("")
  const [sendingChat, setSendingChat] = useState(false)
  const initialCopilot = useMemo(
    () => buildCopilotGreeting(data.rows, data.prefs.summary),
    [data.rows, data.prefs.summary]
  )
  const [messages, setMessages] = useLocal<CopilotMessage[]>(
    data.user,
    "copilot",
    initialCopilot
  )

  const autoSummaryRef = useRef(autoSummary)
  useEffect(() => {
    autoSummaryRef.current = autoSummary
  }, [autoSummary])

  useEffect(() => {
    const pausedAll = read(data.user, "paused", false)
    const summaryMode = data.prefs.summary ? "Auto-MOM" : "Transcript Only"
    const reconciled = platforms.map((_, idx) => {
      const enabled = read(data.user, "integration" + idx, true)
      if (pausedAll || !enabled) return "Paused"
      return summaryMode
    })
    save(data.user, "listenerModes", reconciled)
    queueMicrotask(() => setModes(reconciled))
  }, [data.user, data.prefs.summary])

  useEffect(() => {
    if (typeof window === "undefined") return
    const handler = (event: Event) => {
      const detail = (
        event as CustomEvent<{ key?: string; value?: unknown }>
      ).detail
      if (!detail?.key) return
      if (detail.key === "autoSummary") {
        const nextSummary = Boolean(detail.value)
        setAutoSummary(nextSummary)
        const pausedAll = read(data.user, "paused", false)
        const nextModes = platforms.map((_, idx) => {
          const enabled = read(data.user, "integration" + idx, true)
          if (pausedAll || !enabled) return "Paused"
          return nextSummary ? "Auto-MOM" : "Transcript Only"
        })
        save(data.user, "listenerModes", nextModes)
        setModes(nextModes)
      } else if (
        detail.key === "paused" ||
        detail.key === "integration0" ||
        detail.key === "integration1" ||
        detail.key === "integration2"
      ) {
        const pausedAll = read(data.user, "paused", false)
        const nextModes = platforms.map((_, idx) => {
          const enabled = read(data.user, "integration" + idx, true)
          if (pausedAll || !enabled) return "Paused"
          return autoSummaryRef.current ? "Auto-MOM" : "Transcript Only"
        })
        save(data.user, "listenerModes", nextModes)
        setModes(nextModes)
      } else if (
        detail.key === "listenerModes" &&
        Array.isArray(detail.value)
      ) {
        setModes(detail.value.map(String))
      }
    }
    window.addEventListener(WORKSPACE_SYNC_EVENT, handler)
    return () => window.removeEventListener(WORKSPACE_SYNC_EVENT, handler)
  }, [data.user])

  const stage = stages[step]
  const pageSize = 8

  const scopedRows = useMemo(
    () => filterRowsByRange(data.rows, range),
    [data.rows, range]
  )

  const stageFilterItems = useMemo(
    () => ({
      All: `All (${scopedRows.length})`,
      "PPT Saved": "PPT Saved",
      "Doc Review": "Doc Review",
      "Template Lock": "Template Lock",
      "In progress": "In progress",
      Pending: "Pending",
    }),
    [scopedRows.length]
  )

  const searchTerm = (localQuery || q).toLowerCase().trim()
  const filteredRows = useMemo(
    () =>
      scopedRows.filter(
        (r) =>
          (filter === "All" || filter === r.stage) &&
          (!searchTerm ||
            r.title.toLowerCase().includes(searchTerm) ||
            r.speakers.toLowerCase().includes(searchTerm) ||
            r.template.toLowerCase().includes(searchTerm) ||
            r.client.toLowerCase().includes(searchTerm) ||
            r.stage.toLowerCase().includes(searchTerm))
      ),
    [scopedRows, filter, searchTerm]
  )

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const currentPage = Math.min(page, totalPages - 1)
  const pagedRows = filteredRows.slice(
    currentPage * pageSize,
    currentPage * pageSize + pageSize
  )

  const savedCount = scopedRows.filter((r) => r.stage === "PPT Saved").length
  const reviewCount = scopedRows.filter((r) => r.stage === "Doc Review").length
  const totalMinutes = useMemo(
    () => scopedRows.reduce((sum, r) => sum + r.durationMinutes, 0),
    [scopedRows]
  )

  const { capturedData, minutesData } = useMemo(() => {
    const now = new Date()
    if (range === "Last 7 days") {
      const buckets = Array.from({ length: 7 }, (_, idx) => {
        const offset = 6 - idx
        const d = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - offset
        )
        return {
          key: dayKey(d),
          label: d.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
          current: offset === 0,
        }
      })
      const counts = new Map<string, { calls: number; minutes: number }>()
      for (const r of scopedRows) {
        const dt = new Date(r.startedAt ?? r.createdAt)
        if (!Number.isFinite(dt.getTime())) continue
        const k = dayKey(dt)
        const prev = counts.get(k) ?? { calls: 0, minutes: 0 }
        counts.set(k, {
          calls: prev.calls + 1,
          minutes: prev.minutes + r.durationMinutes,
        })
      }
      return {
        capturedData: buckets.map((b) => ({
          month: b.label,
          calls: counts.get(b.key)?.calls ?? 0,
          current: b.current,
        })),
        minutesData: buckets.map((b) => ({
          month: b.label,
          minutes: counts.get(b.key)?.minutes ?? 0,
        })),
      }
    }

    const buckets = Array.from({ length: 8 }, (_, idx) => {
      const offset = 7 - idx
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1)
      return {
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: d.toLocaleDateString("en-US", { month: "short" }),
        current: offset === 0,
      }
    })
    const counts = new Map<string, { calls: number; minutes: number }>()
    for (const r of scopedRows) {
      const dt = new Date(r.startedAt ?? r.createdAt)
      if (!Number.isFinite(dt.getTime())) continue
      const k = `${dt.getFullYear()}-${dt.getMonth()}`
      const prev = counts.get(k) ?? { calls: 0, minutes: 0 }
      counts.set(k, {
        calls: prev.calls + 1,
        minutes: prev.minutes + r.durationMinutes,
      })
    }
    return {
      capturedData: buckets.map((b) => ({
        month: b.label,
        calls: counts.get(b.key)?.calls ?? 0,
        current: b.current,
      })),
      minutesData: buckets.map((b) => ({
        month: b.label,
        minutes: counts.get(b.key)?.minutes ?? 0,
      })),
    }
  }, [scopedRows, range])

  const activityData = useMemo(() => {
    const now = new Date()
    const minutesByDay = new Map<string, number>()
    for (const r of data.rows) {
      const dt = new Date(r.startedAt ?? r.createdAt)
      if (!Number.isFinite(dt.getTime())) continue
      const k = dayKey(dt)
      minutesByDay.set(k, (minutesByDay.get(k) ?? 0) + r.durationMinutes)
    }
    const priorByWeekday = new Map<number, number>()
    for (let offset = 7; offset <= 34; offset++) {
      const d = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - offset
      )
      const mins = minutesByDay.get(dayKey(d)) ?? 0
      const wd = d.getDay()
      priorByWeekday.set(wd, (priorByWeekday.get(wd) ?? 0) + mins)
    }
    return Array.from({ length: 7 }, (_, idx) => {
      const offset = 6 - idx
      const d = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - offset
      )
      const thisWeek = minutesByDay.get(dayKey(d)) ?? 0
      const priorSum = priorByWeekday.get(d.getDay()) ?? 0
      return {
        day: d.toLocaleDateString("en-US", { weekday: "short" }),
        thisWeek,
        average: Math.round(priorSum / 4),
      }
    })
  }, [data.rows])

  const thisWeekTotal = useMemo(
    () => activityData.reduce((sum, d) => sum + d.thisWeek, 0),
    [activityData]
  )
  const averageTotal = useMemo(
    () => activityData.reduce((sum, d) => sum + d.average, 0),
    [activityData]
  )

  const stageCounts = useMemo(
    () => [
      scopedRows.filter(
        (r) => r.stage === "In progress" || r.stage === "Pending"
      ).length,
      scopedRows.filter(
        (r) => r.stage === "In progress" || r.stage === "Doc Review"
      ).length,
      scopedRows.filter((r) => r.stage === "Doc Review").length,
      scopedRows.filter((r) => r.stage === "Template Lock").length,
      scopedRows.filter((r) => r.stage === "Template Lock").length,
      scopedRows.filter((r) => r.stage === "PPT Saved").length,
    ],
    [scopedRows]
  )

  async function handleSelectListenerMode(
    idx: number,
    mode: (typeof listenerModes)[number]
  ) {
    setOpenListener(null)
    if (mode === "Paused") {
      save(data.user, "integration" + idx, false)
      const nextModes = modes.map((m, i) => (i === idx ? "Paused" : m))
      save(data.user, "listenerModes", nextModes)
      setModes(nextModes)
      emitWorkspaceSync("integration" + idx, false)
      emitWorkspaceSync("listenerModes", nextModes)
      toast(`${platforms[idx]} set to Paused`)
      return
    }

    if (mode === "Auto-MOM" && !data.available.summary) {
      save(data.user, "paused", false)
      save(data.user, "integration" + idx, true)
      const nextModes = platforms.map((_, i) => {
        if (i === idx) return "Transcript Only"
        return read(data.user, "integration" + i, true)
          ? autoSummary
            ? "Auto-MOM"
            : "Transcript Only"
          : "Paused"
      })
      save(data.user, "listenerModes", nextModes)
      setModes(nextModes)
      emitWorkspaceSync("paused", false)
      emitWorkspaceSync("integration" + idx, true)
      emitWorkspaceSync("listenerModes", nextModes)
      toast.error("AI summary generation is disabled on this server.")
      return
    }

    const prevModes = modes
    const prevSummary = autoSummary
    const nextSummary = mode === "Auto-MOM"
    setSavingSummary(true)
    try {
      const res = await fetch("/api/account/notes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preference: "summary", enabled: nextSummary }),
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => null)
        throw new Error(errBody?.error || "Unable to update listener mode.")
      }
      save(data.user, "paused", false)
      save(data.user, "integration" + idx, true)
      const nextModes = platforms.map((_, i) => {
        if (i === idx) return mode
        return read(data.user, "integration" + i, true) ? mode : "Paused"
      })
      save(data.user, "listenerModes", nextModes)
      setModes(nextModes)
      setAutoSummary(nextSummary)
      emitWorkspaceSync("paused", false)
      emitWorkspaceSync("integration" + idx, true)
      emitWorkspaceSync("autoSummary", nextSummary)
      emitWorkspaceSync("listenerModes", nextModes)
      toast(`${platforms[idx]} set to ${mode}`)
    } catch (err) {
      setModes(prevModes)
      setAutoSummary(prevSummary)
      toast.error(
        err instanceof Error ? err.message : "Unable to update listener mode."
      )
    } finally {
      setSavingSummary(false)
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = chatInput.trim()
    if (!trimmed || sendingChat) return
    const withUser: CopilotMessage[] = [
      ...messages,
      { from: "user", text: trimmed },
    ]
    setMessages(withUser)
    setChatInput("")
    setSendingChat(true)
    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          meetingId: data.rows[0]?.id,
        }),
      })
      const text = await res.text()
      type CopilotResponse = {
        error?: string
        reply?: string
        suggestedHref?: string
        suggestedLabel?: string
      }
      let payload: CopilotResponse | null = null
      if (text) {
        try {
          payload = JSON.parse(text) as CopilotResponse
        } catch {
          payload = null
        }
      }
      if (!res.ok) {
        throw new Error(
          payload?.error || `Request failed (${res.status})`
        )
      }
      setMessages([
        ...withUser,
        {
          from: "assistant",
          text:
            payload?.reply ||
            "Open any meeting row below to inspect its transcript or lock a slide template.",
          ...(payload?.suggestedHref
            ? {
                href: payload.suggestedHref,
                label: payload.suggestedLabel,
              }
            : {}),
        },
      ])
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not reach Meeting Copilot."
      toast.error(msg)
      setMessages([...withUser, { from: "assistant", text: msg }])
    } finally {
      setSendingChat(false)
    }
  }

  function handlePipelineCta() {
    if (step === 0) {
      const target = scopedRows.find(
        (r) => r.stage === "In progress" || r.stage === "Pending"
      )
      if (target) {
        router.push("/meetings/" + target.id)
      } else {
        document.getElementById("meeting-url")?.focus()
        toast("Paste a meeting link or upload a recording to begin.")
      }
      return
    }
    if (step === 1) {
      const target = scopedRows.find(
        (r) => r.stage === "In progress" || r.stage === "Doc Review"
      )
      if (target) {
        router.push(
          target.stage === "Doc Review"
            ? "/dashboard?view=calls&meeting=" + target.id
            : "/meetings/" + target.id
        )
        return
      }
      const fallback = scopedRows.find(
        (r) => r.stage === "Template Lock" || r.stage === "PPT Saved"
      )
      if (fallback) {
        router.push("/meetings/" + fallback.id)
      } else {
        document.getElementById("meeting-url")?.focus()
        toast("Create or upload a meeting first to generate MOM.")
      }
      return
    }
    if (step === 2) {
      const target = scopedRows.find((r) => r.stage === "Doc Review")
      router.push(
        target ? "/meetings/" + target.id + "#review" : "/dashboard?view=decks"
      )
      return
    }
    if (step === 3) {
      const target = scopedRows.find((r) => r.stage === "Template Lock")
      router.push(
        target
          ? "/dashboard?view=templates&meeting=" + target.id
          : "/dashboard?view=templates"
      )
      return
    }
    if (step === 4) {
      const lockTarget = scopedRows.find((r) => r.stage === "Template Lock")
      if (lockTarget) {
        router.push("/dashboard?view=templates&meeting=" + lockTarget.id)
        return
      }
      const savedTarget = scopedRows.find((r) => r.stage === "PPT Saved")
      if (savedTarget) {
        router.push("/dashboard?view=decks")
        return
      }
      toast("Approve a meeting summary first to unlock Canvas PPT design.")
      router.push("/dashboard?view=templates")
      return
    }
    const saved = scopedRows.find((r) => r.stage === "PPT Saved")
    if (!saved) toast("No finished presentation yet.")
    else location.assign("/api/meetings/" + saved.id + "/document")
  }

  return (
    <div className="space-y-6">
      {/* Upcoming Scheduled Meetings from Google Calendar */}
      <UpcomingMeetingsCard data={data} />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Row 1, Col 1: Connected Meeting Listeners (mirrors Team Members) */}
        <Card>
          <CardHeader>
            <CardTitle>Meeting Listeners</CardTitle>
            <CardDescription>3 platforms configured</CardDescription>
            <CardAction>
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<a href="/dashboard?view=integrations" />}
              >
                + Configure
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-3">
            {platforms.map((name, idx) => (
              <div
                key={name}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="size-9">
                    <AvatarFallback className="bg-muted text-xs font-semibold text-foreground">
                      {name
                        .split(" ")
                        .map((w) => w[0])
                        .join("")
                        .slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {idx === 0
                        ? "Multi-speaker tab audio"
                        : idx === 1
                          ? "Cloud & live capture"
                          : "Enterprise audio stream"}
                    </p>
                  </div>
                </div>
                <Popover
                  open={openListener === idx}
                  onOpenChange={(open) => setOpenListener(open ? idx : null)}
                >
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 px-2.5 text-xs"
                      />
                    }
                  >
                    <span>{modes[idx]}</span>
                    <ChevronsUpDownIcon className="size-3.5 text-muted-foreground" />
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-40 p-1">
                    {listenerModes.map((mode) => (
                      <Button
                        key={mode}
                        variant={modes[idx] === mode ? "secondary" : "ghost"}
                        size="sm"
                        disabled={savingSummary}
                        className="w-full justify-start text-xs"
                        onClick={() => void handleSelectListenerMode(idx, mode)}
                      >
                        {mode}
                      </Button>
                    ))}
                  </PopoverContent>
                </Popover>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Row 1, Col 2: Meetings Captured BarChart (mirrors Subscriptions) */}
        <Card>
          <CardHeader>
            <CardTitle>Meetings Captured</CardTitle>
            <CardDescription>Recorded calls &amp; uploads</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="text-2xl font-bold tracking-tight">
                {scopedRows.length}
              </div>
              <p className="text-xs text-emerald-700">
                {savedCount} PPT{savedCount === 1 ? "" : "s"} saved to workspace
              </p>
            </div>
            <ChartContainer
              config={capturedChartConfig}
              className="h-32 w-full"
            >
              <BarChart
                data={capturedData}
                margin={{ top: 4, right: 0, left: 0, bottom: 0 }}
              >
                <XAxis
                  dataKey="month"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={6}
                  fontSize={11}
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent hideLabel />}
                />
                <Bar dataKey="calls" radius={[4, 4, 0, 0]}>
                  {capturedData.map((entry) => (
                    <Cell
                      key={entry.month}
                      fill={
                        entry.current ? "var(--primary)" : "var(--muted-foreground)"
                      }
                      fillOpacity={entry.current ? 1 : 0.25}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Row 1, Col 3: Minutes & Decks AreaChart (mirrors Total Revenue) */}
        <Card>
          <CardHeader>
            <CardTitle>Minutes &amp; Decks</CardTitle>
            <CardDescription>Audio transcribed &amp; summarized</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="text-2xl font-bold tracking-tight">
                {totalMinutes} min
              </div>
              <p className="text-xs text-muted-foreground">
                {reviewCount} awaiting Google Doc review
              </p>
            </div>
            <ChartContainer
              config={minutesChartConfig}
              className="h-32 w-full"
            >
              <AreaChart
                data={minutesData}
                margin={{ top: 6, right: 4, left: 4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="minutesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor="var(--primary)"
                      stopOpacity={0.28}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--primary)"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="month"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={6}
                  fontSize={11}
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent hideLabel />}
                />
                <Area
                  dataKey="minutes"
                  type="monotone"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  fill="url(#minutesFill)"
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Row 2, Col 1: Meeting Copilot Chat Widget (mirrors Support Chat) */}
        <Card className="flex flex-col">
          <CardHeader className="flex-row items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar className="size-9">
                <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                  AI
                </AvatarFallback>
              </Avatar>
              <div>
                <CardTitle>Meeting Copilot</CardTitle>
                <CardDescription>MOM &amp; Slide Assistant</CardDescription>
              </div>
            </div>
            <CardAction>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8 rounded-full"
                      aria-label="New meeting"
                      onClick={() =>
                        document.getElementById("meeting-url")?.focus()
                      }
                    />
                  }
                >
                  <PlusIcon className="size-4" />
                </TooltipTrigger>
                <TooltipContent>Start a new meeting</TooltipContent>
              </Tooltip>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-2.5">
            {messages.slice(-4).map((m, i) => (
              <div
                key={i}
                className={cn(
                  "max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed",
                  m.from === "user"
                    ? "ml-auto bg-primary text-primary-foreground"
                    : "bg-muted text-foreground"
                )}
              >
                <p className="whitespace-pre-wrap">{m.text}</p>
                {m.href && (
                  <a
                    href={m.href}
                    className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium text-primary hover:underline"
                  >
                    <span>{m.label || "Open"}</span>
                    <ChevronRightIcon className="size-3" />
                  </a>
                )}
              </div>
            ))}
            {sendingChat && (
              <div className="max-w-[85%] rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                Thinking…
              </div>
            )}
          </CardContent>
          <CardFooter className="bg-transparent pt-2 pb-4">
            <form
              onSubmit={(e) => void handleSendChat(e)}
              className="flex w-full items-center gap-2"
            >
              <Input
                placeholder="Ask about a meeting..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={sendingChat}
                className="h-9 flex-1"
              />
              <Button
                type="submit"
                size="icon"
                className="size-9 shrink-0"
                aria-label="Send message"
                disabled={!chatInput.trim() || sendingChat}
              >
                <SendIcon className="size-4" />
              </Button>
            </form>
          </CardFooter>
        </Card>

        {/* Row 2, Cols 2-3: Pipeline Activity Dual LineChart (mirrors Exercise Minutes) */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Pipeline Activity</CardTitle>
            <CardDescription>
              Transcripts, MOM docs, and Canvas PPTs processed this week.
            </CardDescription>
            <CardAction>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  const saved = scopedRows.find((r) => r.stage === "PPT Saved")
                  if (saved) {
                    location.assign("/api/meetings/" + saved.id + "/document")
                  } else {
                    toast("No finished presentation to export yet.")
                  }
                }}
              >
                <DownloadIcon className="size-3.5" />
                <span>Export</span>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-6 text-xs">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-primary" />
                <span className="text-muted-foreground">This week</span>
                <span className="font-semibold text-foreground">
                  {thisWeekTotal} min
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-muted-foreground/40" />
                <span className="text-muted-foreground">Average</span>
                <span className="font-semibold text-foreground">
                  {averageTotal} min
                </span>
              </div>
            </div>
            <ChartContainer
              config={activityChartConfig}
              className="h-52 w-full"
            >
              <LineChart
                data={activityData}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  fontSize={12}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  fontSize={11}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line
                  dataKey="thisWeek"
                  type="monotone"
                  stroke="var(--primary)"
                  strokeWidth={2.25}
                  dot={false}
                />
                <Line
                  dataKey="average"
                  type="monotone"
                  stroke="var(--muted-foreground)"
                  strokeOpacity={0.45}
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Row 3: Saved Meetings, Review Docs & PPTs Table (full width) */}
        <Card className="lg:col-span-3">
          <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Saved Meetings, Review Docs &amp; PPTs</CardTitle>
              <CardDescription>
                Review transcripts, approve Google Docs, and download Canvas
                PPTs.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Filter meetings..."
                value={localQuery}
                onChange={(e) => {
                  setLocalQuery(e.target.value)
                  setPage(0)
                }}
                className="h-8 w-40 text-xs sm:w-44"
              />
              <Select
                items={stageFilterItems}
                value={filter}
                onValueChange={(val) => {
                  if (val) {
                    setFilter(val)
                    setPage(0)
                  }
                }}
              >
                <SelectTrigger className="h-8 w-36 text-xs">
                  <SelectValue placeholder="Stage" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">
                    All ({scopedRows.length})
                  </SelectItem>
                  <SelectItem value="PPT Saved">PPT Saved</SelectItem>
                  <SelectItem value="Doc Review">Doc Review</SelectItem>
                  <SelectItem value="Template Lock">Template Lock</SelectItem>
                  <SelectItem value="In progress">In progress</SelectItem>
                  <SelectItem value="Pending">Pending</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<a href="/dashboard?view=calls" />}
                className="h-8 gap-1 text-xs"
              >
                <span>View all</span>
                <ChevronRightIcon className="size-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-4 text-xs">
                    Meeting &amp; Speakers
                  </TableHead>
                  <TableHead className="px-4 text-xs">Template</TableHead>
                  <TableHead className="px-4 text-xs">Pipeline Stage</TableHead>
                  <TableHead className="px-4 text-right text-xs">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedRows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="px-4 py-3">
                      <a
                        className="font-medium hover:underline"
                        href={"/meetings/" + r.id}
                      >
                        {r.title}
                      </a>
                      <p className="text-xs text-muted-foreground">
                        {r.speakers}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 text-xs text-muted-foreground">
                      {r.template}
                    </TableCell>
                    <TableCell className="px-4">
                      <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-0.5 text-xs font-medium">
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            stageDotClass(r.stage)
                          )}
                        />
                        {r.stage}
                      </span>
                    </TableCell>
                    <TableCell className="px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Action label={r.primary} id={r.id} />
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                aria-label="Open menu"
                              />
                            }
                          >
                            <MoreHorizontalIcon className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              render={<a href={"/meetings/" + r.id} />}
                            >
                              Open meeting
                            </DropdownMenuItem>
                            {r.stage === "Template Lock" && (
                              <DropdownMenuItem
                                render={
                                  <a
                                    href={
                                      "/dashboard?view=templates&meeting=" + r.id
                                    }
                                  />
                                }
                              >
                                Choose template
                              </DropdownMenuItem>
                            )}
                            {r.stage === "PPT Saved" && (
                              <>
                                <DropdownMenuItem
                                  render={
                                    <a
                                      href={"/api/meetings/" + r.id + "/document"}
                                    />
                                  }
                                >
                                  Download PPT
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  render={
                                    <a
                                      href={
                                        "/dashboard?view=email&meeting=" + r.id
                                      }
                                    />
                                  }
                                >
                                  Send Email
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {!pagedRows.length && (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="p-6 text-center text-muted-foreground"
                    >
                      No meetings to show.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
          <CardFooter className="justify-between bg-transparent py-3 text-xs text-muted-foreground">
            <span>
              {filteredRows.length === 0
                ? "0 of 0 meetings"
                : `${currentPage * pageSize + 1} - ${Math.min(
                    (currentPage + 1) * pageSize,
                    filteredRows.length
                  )} of ${filteredRows.length} meetings`}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-7"
                aria-label="Previous page"
                disabled={currentPage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeftIcon className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="size-7"
                aria-label="Next page"
                disabled={currentPage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          </CardFooter>
        </Card>
      </div>

      {/* Compact 6-stage Pipeline Inspector */}
      <Card>
        <CardHeader>
          <CardTitle>End-to-End Pipeline</CardTitle>
          <CardDescription>Click any stage to inspect</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
            {pipeline.map(([a, b], i) => (
              <Button
                key={a}
                variant={step === i ? "secondary" : "outline"}
                aria-pressed={step === i}
                onClick={() => setStep(i)}
                className="h-auto flex-col items-start gap-1 rounded-md p-3 text-xs aria-pressed:border-primary/40"
              >
                <span className="flex w-full items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span>
                    {i + 1}. {a}
                  </span>
                  <span>{stageCounts[i]}</span>
                </span>
                <span className="font-medium">{b}</span>
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/30 p-3.5">
            <span className="text-primary">
              <Icon name={stage.icon} />
            </span>
            <div className="min-w-48 flex-1">
              <strong className="text-sm">{stage.title}</strong>
              <p className="text-xs text-muted-foreground">{stage.desc}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handlePipelineCta}
            >
              {stage.cta}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
