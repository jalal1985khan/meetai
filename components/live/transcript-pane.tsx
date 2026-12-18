"use client"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

import { useEffect, useRef, useState } from "react"
import { ArrowDownIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { Participant, TranscriptSegment } from "@prisma/client"

function formatTimestamp(startAt: Date, origin: Date) {
  const seconds = Math.max(
    0,
    Math.floor((new Date(startAt).getTime() - origin.getTime()) / 1000)
  )
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0")
  const ss = String(seconds % 60).padStart(2, "0")
  return `${mm}:${ss}`
}

export function TranscriptPane({
  segments,
  participants,
  startedAt,
  highlightId,
  interim,
  listening,
  speakerFallback = "You",
  editableMeetingId,
}: {
  segments: TranscriptSegment[]
  participants: Participant[]
  startedAt: Date | null
  highlightId?: string | null
  interim?: string
  listening?: boolean
  editableMeetingId?: string
  speakerFallback?: string
}) {
  const router = useRouter()
  const [editing, setEditing] = useState("")
  const [saving, setSaving] = useState(false)
  const [autoScroll, setAutoScroll] = useState(true)
  const scrollRootRef = useRef<HTMLDivElement | null>(null)
  const listRef = useRef<HTMLOListElement | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const autoScrollRef = useRef(true)

  useEffect(() => {
    autoScrollRef.current = autoScroll
  }, [autoScroll])

  useEffect(() => {
    const root = scrollRootRef.current
    if (!root) return
    const viewport = root.querySelector<HTMLElement>(
      '[data-slot="scroll-area-viewport"]'
    )
    if (!viewport) return

    const onScroll = () => {
      const distanceFromBottom =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight
      const nearBottom = distanceFromBottom <= 80
      autoScrollRef.current = nearBottom
      setAutoScroll(nearBottom)
    }

    viewport.addEventListener("scroll", onScroll, { passive: true })
    return () => viewport.removeEventListener("scroll", onScroll)
  }, [segments.length, interim])

  useEffect(() => {
    const list = listRef.current
    const root = scrollRootRef.current
    const viewport = root?.querySelector<HTMLElement>(
      '[data-slot="scroll-area-viewport"]'
    )
    if (!list || !viewport) return

    const scrollToBottom = () => {
      if (!autoScrollRef.current) return
      viewport.scrollTop = viewport.scrollHeight
    }

    scrollToBottom()
    const observer = new ResizeObserver(scrollToBottom)
    observer.observe(list)
    return () => observer.disconnect()
  }, [segments.length, interim, listening])
  async function save(segment: TranscriptSegment, name: string) {
    setSaving(true)
    try {
      const res = await fetch(
        "/api/meetings/" + editableMeetingId + "/speaker",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            segmentId: segment.id,
            participantId: segment.participantId,
            name,
          }),
        }
      )
      if (!res.ok) {
        toast.error((await res.json()).error)
        return
      }
      setEditing("")
      router.refresh()
      toast.success(
        "Speaker updated. Check the minutes for any name corrections."
      )
    } catch {
      toast.error("Could not save speaker.")
    } finally {
      setSaving(false)
    }
  }
  const origin = startedAt ?? segments[0]?.startAt ?? new Date()
  const names = new Map(participants.map((item) => [item.id, item.displayName]))

  if (segments.length === 0 && !interim) {
    return (
      <div className="flex h-full flex-col gap-3 p-4">
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>
              {listening ? "Listening" : "No transcript segments"}
            </EmptyTitle>
            <EmptyDescription>
              {listening
                ? "Speak clearly. Finalized lines appear here with a timestamp. Interim text stays muted until it is confirmed."
                : "Start capture to transcribe from this browser. Finalized speech is saved; nothing is invented while audio is unavailable."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  }

  return (
    <div ref={scrollRootRef} className="relative h-full min-h-0">
      <ScrollArea className="h-full">
        <ol ref={listRef} className="flex flex-col gap-3 p-4 pb-24">
        {segments.map((segment) => (
          <li
            key={segment.id}
            id={`segment-${segment.id}`}
            className={
              highlightId === segment.id
                ? "rounded-lg bg-muted p-2"
                : "rounded-lg p-2"
            }
          >
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <time className="font-mono">
                {formatTimestamp(segment.startAt, origin)}
              </time>
              <span>
                {segment.participantId
                  ? (names.get(segment.participantId) ?? speakerFallback)
                  : speakerFallback}
              </span>
              {editableMeetingId && (
                <Button
                  variant="ghost"
                  className="underline"
                  onClick={() =>
                    setEditing(editing === segment.id ? "" : segment.id)
                  }
                >
                  {editing === segment.id ? "Cancel" : "Edit speaker"}
                </Button>
              )}
              {segment.modifiedAt ? (
                <span className="inline-flex items-center rounded-sm bg-primary/10 px-1 py-0.5 text-[10px] font-medium text-primary">
                  Enhanced
                </span>
              ) : null}
            </div>
            {editing === segment.id && (
              <form
                className="my-2 flex gap-2 text-sm"
                method="post"
                onSubmit={(e) => {
                  e.preventDefault()
                  void save(
                    segment,
                    new FormData(e.currentTarget).get("speaker") as string
                  )
                }}
              >
                <Input
                  className="min-w-0 rounded border px-2 py-1"
                  aria-label="Speaker name"
                  name="speaker"
                  required
                  maxLength={80}
                  list="speaker-options"
                  defaultValue={names.get(segment.participantId ?? "")}
                />
                <datalist id="speaker-options">
                  {participants.map((p) => (
                    <option key={p.id} value={p.displayName} />
                  ))}
                </datalist>
                <Button type="submit" disabled={saving}>
                  Save speaker
                </Button>
              </form>
            )}
            <p className="text-sm">{segment.text}</p>
            {segment.rawText && segment.rawText !== segment.text ? (
              <details className="mt-2 text-xs text-muted-foreground">
                <summary className="cursor-pointer">
                  Original transcript
                </summary>
                <p className="mt-1 whitespace-pre-wrap">{segment.rawText}</p>
              </details>
            ) : null}
          </li>
        ))}
        {interim ? (
          <li className="rounded-lg p-2 text-muted-foreground">
            <div className="text-xs">Listening</div>
            <p className="text-sm">{interim}</p>
          </li>
        ) : null}
        <div ref={bottomRef} aria-hidden="true" />
      </ol>
      </ScrollArea>
      {listening && !autoScroll && (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="absolute right-4 bottom-20 gap-1.5 rounded-full shadow-md"
          onClick={() => {
            setAutoScroll(true)
            const viewport = scrollRootRef.current?.querySelector<HTMLElement>(
              '[data-slot="scroll-area-viewport"]'
            )
            if (viewport) {
              viewport.scrollTo({
                top: viewport.scrollHeight,
                behavior: "smooth",
              })
            }
          }}
        >
          <ArrowDownIcon className="size-3.5" />
          <span>Jump to live</span>
        </Button>
      )}
    </div>
  )
}
