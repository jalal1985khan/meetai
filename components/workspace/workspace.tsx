"use client"
import { useState } from "react"
import {
  BellIcon,
  CalendarIcon,
  DownloadIcon,
  LogOutIcon,
  SettingsIcon,
  UserIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { signOutAction } from "@/app/actions/auth"
import { toast } from "sonner"
import {
  Icon,
  Tag,
  DATE_RANGES,
  filterRowsByRange,
  type DateRange,
  type Props,
} from "./shared"
import { Dashboard } from "./dashboard"
import { CalendarView } from "./calendar"
import { Calls, Decks } from "./documents"
import { Templates } from "./templates"
import { Email, Integrations } from "./delivery"
import { Profile, Settings } from "./preferences"
import { QuickJoinBar, UploadRecordingButton } from "./quick-join"

const screens = [
  [
    "Overview",
    "Dashboard",
    "Listen to live calls, generate MOM & review docs, lock your template, build slides on Canvas, and download or email.",
    "meetings, docs, PPT…",
    Dashboard,
  ],
  [
    "Recent Calls",
    "Multi-Speaker Calls & MOM",
    "Inspect raw multi-speaker transcripts, review generated MOM outcomes, and open the Google Doc draft.",
    "transcripts, speakers",
    Calls,
  ],
  [
    "Proposals & Decks",
    "Review Docs & Canvas PPTs",
    "Approve Google Doc drafts, dispatch locked templates to Canvas, and download or email finished PPTs.",
    "review docs, PPTs",
    Decks,
  ],
  [
    "Templates",
    "Template Selection & Lock",
    "Pass your approved Google Doc through a template, lock it, and dispatch to Canvas for PPT build.",
    "templates…",
    Templates,
  ],
  [
    "Email Sequences",
    "Email Sequences",
    "Deliver finished Canvas PPT decks via email or prepare post-MOM follow-ups.",
    "sequences…",
    Email,
  ],
  [
    "Integrations",
    "Integrations",
    "Connect online meeting listeners, Google Docs for manual review, Canvas PPT builder, and email delivery.",
    "integrations…",
    Integrations,
  ],
  [
    "Settings",
    "Settings",
    "Configure multi-speaker transcription, MOM & Google Doc review gates, template locking, and Canvas PPT output.",
    "settings…",
    Settings,
  ],
  [
    "Profile",
    "Profile & Privacy",
    "Your sign-in provider manages your profile. Privacy controls, AI notes, and account deletion live here.",
    "settings…",
    Profile,
  ],
  [
    "Calendar",
    "Calendar",
    "View upcoming Google Calendar events and start transcribing meetings with one click.",
    "events, locations…",
    CalendarView,
  ],
] as const

const dateRanges = DATE_RANGES

export function Workspace({ data }: { data: Props["data"] }) {
  const [query, set] = useState("")
  const [range, setRange] = useState<DateRange>("Last 30 days")
  const [label, title, description, search, Screen] = screens[data.i]
  const pendingReview = data.rows.filter((r) => r.stage === "Doc Review")
  const scopedRows = filterRowsByRange(data.rows, range)
  const savedInRange = scopedRows.find((r) => r.stage === "PPT Saved")

  async function exportAccountData() {
    try {
      const res = await fetch("/api/account/export")
      if (!res.ok) {
        let message = `Export failed (${res.status}).`
        try {
          const body = (await res.json()) as { error?: string }
          if (body?.error) message = body.error
        } catch {
          // ignore non-JSON error body
        }
        toast.error(message)
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "first-things-data.json"
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success("Exported account data JSON.")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed.")
    }
  }

  function exportMeetingsCsv() {
    if (!scopedRows.length) {
      toast("No meetings in this range to export.")
      return
    }
    const csv = [
      "Title,Platform,Stage,Speakers,Template,Date",
      ...scopedRows.map((r) =>
        [
          r.title,
          r.client,
          r.stage,
          r.speakers,
          r.template,
          r.startedAt ?? r.createdAt,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "meetings-summary.csv"
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    toast("Exported meetings summary CSV.")
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-md md:px-8">
        <SidebarTrigger id="open-nav-btn" />
        <Separator orientation="vertical" className="h-4" />
        <Breadcrumb className="mr-auto">
          <BreadcrumbList className="flex-nowrap">
            <BreadcrumbItem className="hidden sm:block">
              <BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden sm:block">
              /
            </BreadcrumbSeparator>
            <BreadcrumbItem>
              <BreadcrumbPage className="font-semibold">{label}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="ml-auto flex items-center gap-2">
          <QuickJoinBar data={data} />
          <UploadRecordingButton data={data} />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label="Notifications"
                className="relative"
              />
            }
          >
            <BellIcon className="size-4" />
            {pendingReview.length > 0 && (
              <span className="absolute top-2 right-2 size-2 rounded-full bg-primary" />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                Notifications ({pendingReview.length})
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {pendingReview.length ? (
              pendingReview.slice(0, 4).map((r) => (
                <DropdownMenuItem
                  key={r.id}
                  render={<a href={"/meetings/" + r.id} />}
                  className="flex flex-col items-start gap-0.5"
                >
                  <span className="font-medium">{r.title}</span>
                  <span className="text-xs text-muted-foreground">
                    Awaiting Google Doc review
                  </span>
                </DropdownMenuItem>
              ))
            ) : (
              <div className="px-2 py-3 text-xs text-muted-foreground">
                No meetings awaiting review right now.
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="hidden lg:block">
          <Tag>Meeting → Doc → PPT</Tag>
        </div>
        <Separator orientation="vertical" className="hidden h-4 sm:block" />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label="Account menu"
                className="rounded-full"
              />
            }
          >
            <Avatar className="size-8">
              <AvatarFallback className="bg-primary text-xs text-primary-foreground">
                {data.fields.initials}
              </AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-0.5">
                  <p className="truncate text-sm font-medium">
                    {data.fields.user}
                  </p>
                  {data.fields.email && (
                    <p className="truncate text-xs text-muted-foreground">
                      {data.fields.email}
                    </p>
                  )}
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<a href="/account" />}>
              <UserIcon className="size-4" />
              Profile &amp; Privacy
            </DropdownMenuItem>
            <DropdownMenuItem render={<a href="/settings" />}>
              <SettingsIcon className="size-4" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <form action={signOutAction}>
              <DropdownMenuItem
                nativeButton={true}
                render={<button type="submit" className="w-full" />}
              >
                <LogOutIcon className="size-4" />
                Sign out
              </DropdownMenuItem>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <div
        className={
          "w-full space-y-6 px-4 py-6 text-sm [overflow-wrap:anywhere] md:px-8 " +
          (data.i === 6 || data.i === 7 ? "max-w-4xl" : "max-w-7xl")
        }
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif text-[28px]/[34px] font-bold tracking-tight text-balance md:text-[34px]/[40px]">
              {title}
              {!data.i && (
                <span className="ml-3 text-primary">
                  <Icon name="auto_awesome" />
                </span>
              )}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
          {!data.i && (
            <div className="flex flex-wrap items-center gap-2">
              <Popover>
                <PopoverTrigger
                  render={
                    <Button variant="outline" className="gap-2 bg-card" />
                  }
                >
                  <CalendarIcon className="size-4 text-muted-foreground" />
                  <span>{range}</span>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-48 p-1">
                  {dateRanges.map((opt) => (
                    <Button
                      key={opt}
                      variant={range === opt ? "secondary" : "ghost"}
                      size="sm"
                      className="w-full justify-start"
                      onClick={() => {
                        setRange(opt)
                        toast(`Showing ${opt.toLowerCase()}`)
                      }}
                    >
                      {opt}
                    </Button>
                  ))}
                </PopoverContent>
              </Popover>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button className="gap-2" />}
                >
                  <DownloadIcon className="size-4" />
                  <span>Export</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuItem onClick={exportAccountData}>
                    Export Account Data (JSON)
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={exportMeetingsCsv}>
                    Export Meetings Summary (CSV)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!savedInRange}
                    onClick={() => {
                      if (savedInRange) {
                        location.assign(
                          "/api/meetings/" + savedInRange.id + "/document"
                        )
                      }
                    }}
                  >
                    Download Latest PPTX
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
        <Input
          className="bg-card sm:hidden"
          type="search"
          aria-label={"Search " + label}
          placeholder={"Search " + search}
          value={query}
          onChange={(e) => set(e.target.value)}
        />
        <Screen data={data} q={query.toLowerCase().trim()} range={range} />
      </div>
    </>
  )
}
