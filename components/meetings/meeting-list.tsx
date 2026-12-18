"use client"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

import Link from "next/link"
import { useState } from "react"
import {
  Download,
  FileText,
  Presentation,
  AudioLines,
  Search,
} from "lucide-react"
import type { listMeetings } from "@/lib/meetings/service"
import { STATUS_LABEL } from "@/lib/meetings/labels"

type Row = Awaited<ReturnType<typeof listMeetings>>[number]
function stage(m: Row) {
  if (m.document?.lockedAt) return "PPT saved"
  if (m.document?.approvedAt) return "Choose template"
  if (m.status === "ready" || m.status === "failed") return "Review minutes"
  return "In progress"
}
const filters = [
  "All",
  "In progress",
  "Review minutes",
  "Choose template",
  "PPT saved",
]

export function MeetingList({ meetings }: { meetings: Row[] }) {
  const [filter, setFilter] = useState("All")
  const [query, setQuery] = useState("")
  const shown = meetings.filter(
    (m) =>
      (filter === "All" || stage(m) === filter) &&
      [m.title, ...m.participants.map((p) => p.displayName)]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  )
  return (
    <>
      <div className="my-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {filters.map((label) => {
            const count = meetings.filter(
              (m) => label === "All" || stage(m) === label
            ).length
            return count > 0 ? (
              <Button
                variant="ghost"
                key={label}
                aria-pressed={filter === label}
                className="rounded-full px-3 py-2 text-xs font-medium hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                onClick={() => setFilter(label)}
              >
                {label} ({count})
              </Button>
            ) : null
          })}
        </div>
        <Label className="flex w-full items-center gap-2 rounded-xl border px-3 py-2 sm:w-60">
          <Search size={16} />
          <Input
            type="search"
            aria-label="Search meetings"
            placeholder="Meeting or speaker"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 text-sm outline-none"
          />
        </Label>
      </div>
      <ul className="divide-y border-t">
        {shown.map((m) => {
          const status = stage(m)
          const Icon = m.document?.lockedAt
            ? Presentation
            : status === "In progress"
              ? AudioLines
              : FileText
          const speakers = m.participants.map((p) => p.displayName)
          return (
            <li key={m.id} className="flex flex-wrap items-center gap-3 py-4">
              <div className="rounded-xl bg-[#FDECE8] p-3 text-[#C94528]">
                <Icon size={20} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Link
                  href={"/meetings/" + m.id}
                  className="truncate font-medium hover:underline"
                >
                  {m.title}
                </Link>
                <p
                  className="truncate text-xs text-muted-foreground"
                  title={speakers.join(", ")}
                >
                  {new Intl.DateTimeFormat("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "UTC",
                  }).format(new Date(m.startedAt ?? m.createdAt))}{" "}
                  UTC ·{" "}
                  {speakers.length
                    ? speakers.slice(0, 3).join(", ") +
                      (speakers.length > 3 ? " +" + (speakers.length - 3) : "")
                    : "No speakers yet"}
                </p>
              </div>
              <div className="flex w-full flex-wrap items-center justify-between gap-3 text-sm md:w-auto md:gap-6">
                <span className="rounded-md bg-muted px-2 py-1 text-xs">
                  {m.document?.template ??
                    (status === "In progress"
                      ? STATUS_LABEL[m.status]
                      : m._count.segments === 1
                        ? "1 transcript entry"
                        : m._count.segments + " transcript entries")}
                </span>
                {m.document?.lockedAt ? (
                  <a
                    className="flex items-center gap-2 font-medium text-primary hover:underline"
                    href={"/api/meetings/" + m.id + "/document"}
                  >
                    <Download size={16} />
                    Download PPTX
                  </a>
                ) : (
                  <Link
                    className="font-medium text-primary hover:underline"
                    href={"/meetings/" + m.id + "#review"}
                  >
                    {status === "In progress" ? "Open meeting" : status}
                  </Link>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {!shown.length && (
        <p className="py-5 text-sm text-muted-foreground">
          No meetings match this search.
        </p>
      )}
    </>
  )
}
