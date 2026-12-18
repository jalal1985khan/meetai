"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import {
  Link2Icon,
  MicIcon,
  SparklesIcon,
  UploadIcon,
  UsersIcon,
  VideoIcon,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { upload } from "./upload"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
  WORKSPACE_SYNC_EVENT,
  Confirm,
  api,
  emitWorkspaceSync,
  read,
  useLocal,
  useTask,
  type Props,
} from "./shared"

export const LANGUAGE_ITEMS: Record<string, string> = {
  auto: "Auto-detect",
  "en-IN": "English (India)",
  "en-US": "English (US)",
  "en-GB": "English (UK)",
  "hi-IN": "Hindi",
  "es-ES": "Spanish (Spain)",
  "fr-FR": "French",
  "de-DE": "German",
}

export const TEMPLATE_ITEMS: Record<string, string> = {
  "Executive Summary Deck": "Executive Summary",
  "Technical Scope Proposal": "Technical Scope",
  "ROI & Business Case": "ROI & Business Case",
  "Quick Renewal": "Quick Renewal",
  "Agency Retainer": "Agency Retainer",
}

export function detectMeetingPlatform(rawUrl: string) {
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (!["http:", "https:"].includes(parsed.protocol)) return null
    const host = parsed.hostname.toLowerCase()
    if (!host.includes(".")) return null
    if (host.includes("zoom.")) {
      return { index: 1, name: "Zoom", short: "Zoom" } as const
    }
    if (host.includes("teams.")) {
      return { index: 2, name: "Microsoft Teams", short: "Teams" } as const
    }
    if (host.includes("meet.google.")) {
      return { index: 0, name: "Google Meet", short: "Meet" } as const
    }
    return { index: 0, name: "Meeting Link", short: "Web" } as const
  } catch {
    return null
  }
}

export function QuickJoinBar({ data }: { data: Props["data"] }) {
  const [url, setUrl] = useState("")
  const [open, setOpen] = useState(false)
  const [language, setLanguage] = useState("auto")
  const [templateChoice, setTemplateChoice] = useLocal(
    data.user,
    "template",
    "Executive Summary Deck"
  )
  const [autoSummary, setAutoSummary] = useState(!!data.prefs.summary)
  const [savingSummary, setSavingSummary] = useState(false)
  const { busy, run } = useTask()

  useEffect(() => {
    if (typeof window === "undefined") return
    const handler = (event: Event) => {
      const detail = (
        event as CustomEvent<{ key?: string; value?: unknown }>
      ).detail
      if (detail?.key === "autoSummary") {
        setAutoSummary(Boolean(detail.value))
      }
    }
    window.addEventListener(WORKSPACE_SYNC_EVENT, handler)
    return () => window.removeEventListener(WORKSPACE_SYNC_EVENT, handler)
  }, [])

  const detected = detectMeetingPlatform(url)

  async function handleAutoSummaryChange(next: boolean) {
    if (savingSummary) return
    if (next && !data.available.summary) {
      toast.error("AI summary generation is disabled on this server.")
      return
    }
    const prev = autoSummary
    setAutoSummary(next)
    setSavingSummary(true)
    try {
      const notesRes = await fetch("/api/account/notes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preference: "summary", enabled: next }),
      })
      if (!notesRes.ok) {
        const errBody = await notesRes.json().catch(() => null)
        throw new Error(
          errBody?.error || "Unable to update auto-summary preference."
        )
      }
      if (data.docs.connected) {
        const docsRes = await fetch("/api/account/google-docs", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ automatic: next }),
        })
        if (!docsRes.ok) {
          const errBody = await docsRes.json().catch(() => null)
          emitWorkspaceSync("autoSummary", next)
          toast.error(
            errBody?.error ||
              "Auto-MOM updated, but Google Docs automatic export failed to update."
          )
          return
        }
      }
      emitWorkspaceSync("autoSummary", next)
    } catch (err) {
      setAutoSummary(prev)
      toast.error(
        err instanceof Error
          ? err.message
          : "Unable to update auto-summary preference."
      )
    } finally {
      setSavingSummary(false)
    }
  }

  async function start() {
    const platform = detected?.index ?? 0
    if (
      read(data.user, "paused", false) ||
      !read(data.user, "integration" + platform, true)
    ) {
      throw Error("Enable the meeting listener in Settings or Integrations.")
    }
    const { meeting } = await api("", {
      meetUrl: url.trim(),
      sourceMode: "browser_capture",
      language,
      template: templateChoice,
    })
    location.assign("/meetings/" + meeting.id)
  }

  function handleUrlChange(next: string) {
    setUrl(next)
    if (detectMeetingPlatform(next)) {
      setOpen(true)
    } else if (!next.trim()) {
      setOpen(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className="relative hidden items-center md:flex">
        <Link2Icon className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
        <PopoverTrigger
          nativeButton={false}
          render={<div className="flex items-center" />}
        >
          <Input
            type="url"
            aria-label="Quick join meeting link"
            placeholder="Paste Meet, Zoom, or Teams link…"
            value={url}
            onChange={(e) => handleUrlChange(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text")
              if (detectMeetingPlatform(pasted)) {
                setTimeout(() => setOpen(true), 0)
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && detected) {
                e.preventDefault()
                setOpen(true)
              }
            }}
            className={
              detected
                ? "h-9 w-72 bg-card pr-16 pl-9 text-xs lg:w-96 xl:w-[28rem]"
                : "h-9 w-72 bg-card pr-4 pl-9 text-xs lg:w-96 xl:w-[28rem]"
            }
          />
          {detected && (
            <Badge
              variant="secondary"
              className="pointer-events-none absolute right-1.5 h-6 px-2 text-[11px]"
            >
              {detected.short}
            </Badge>
          )}
        </PopoverTrigger>
      </div>
      <PopoverContent align="start" className="w-80 space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {detected?.index === 2 ? (
              <UsersIcon className="size-4 text-primary" />
            ) : (
              <VideoIcon className="size-4 text-primary" />
            )}
            <span className="text-sm font-semibold">
              {detected ? detected.name : "Paste a meeting link"}
            </span>
          </div>
          {detected && (
            <Badge variant="outline" className="gap-1 text-[11px]">
              <SparklesIcon className="size-3 text-primary" />
              Auto-detected
            </Badge>
          )}
        </div>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            run(start)
          }}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <Label className="text-xs">Language</Label>
              <Select
                items={LANGUAGE_ITEMS}
                value={language}
                onValueChange={(v) => v && setLanguage(v)}
              >
                <SelectTrigger className="h-8 w-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(LANGUAGE_ITEMS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Template</Label>
              <Select
                items={TEMPLATE_ITEMS}
                value={templateChoice}
                onValueChange={(v) => v && setTemplateChoice(v)}
              >
                <SelectTrigger className="h-8 w-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TEMPLATE_ITEMS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="quick-auto-mom"
              checked={autoSummary}
              disabled={savingSummary}
              onCheckedChange={(checked) =>
                void handleAutoSummaryChange(checked === true)
              }
            />
            <Label
              htmlFor="quick-auto-mom"
              className="text-xs font-normal text-muted-foreground"
            >
              Auto-generate MOM &amp; Google Doc on finish
            </Label>
          </div>

          <Button
            type="submit"
            disabled={busy || !detected}
            className="w-full gap-2"
          >
            <MicIcon className="size-4" />
            <span>Start Listening</span>
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}

export function UploadRecordingButton({ data }: { data: Props["data"] }) {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File>()
  const [progress, setProgress] = useState("")
  const [confirm, setConfirm] = useState(false)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!progress) setOpen(next)
      }}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <DialogTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Upload recording"
                  className="size-9 shrink-0 bg-card"
                />
              }
            />
          }
        >
          <UploadIcon className="size-4" />
        </TooltipTrigger>
        <TooltipContent>Upload recording (MP3, MP4, WAV, M4A)</TooltipContent>
      </Tooltip>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upload Recording</DialogTitle>
          <DialogDescription>
            Drop a multi-speaker audio or video file (MP3, MP4, WAV, or M4A) to
            transcribe and summarize.
          </DialogDescription>
        </DialogHeader>
        <div
          className="space-y-3 rounded-lg border border-dashed p-5"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            setFile(e.dataTransfer.files[0])
          }}
        >
          <div className="flex items-center gap-2 text-xs font-medium">
            <UploadIcon className="size-4 text-primary" />
            <span>Drop MP3, MP4, WAV, or M4A</span>
          </div>
          <Input
            type="file"
            aria-label="Browse recording file"
            accept="audio/*,video/*"
            onChange={(e) => setFile(e.target.files?.[0])}
          />
          {(progress || file?.name) && (
            <p className="truncate text-xs text-muted-foreground">
              {progress || file?.name}
            </p>
          )}
          <Button
            className="w-full"
            disabled={!file || !!progress}
            onClick={() => setConfirm(true)}
          >
            {progress ? progress : "Transcribe & Summarize"}
          </Button>
          {confirm && file && (
            <Confirm
              title="Transcribe recording?"
              description="Confirm permission to transcribe this recording using your audio allowance."
              close={() => setConfirm(false)}
              accept={async () => {
                setConfirm(false)
                setProgress("Processing…")
                try {
                  await upload(file, setProgress, {
                    language: "auto",
                    template:
                      read(data.user, "template", "Executive Summary Deck") ||
                      "Executive Summary Deck",
                  })
                } finally {
                  setProgress("")
                }
              }}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
