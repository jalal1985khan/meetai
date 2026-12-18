import { useState, useEffect, useRef } from "react"
import { toast } from "sonner"
import { Card, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog"
import { cn } from "@/lib/utils"
import type { WorkspaceData } from "@/lib/workspace"
import type { getMeeting } from "@/lib/meetings/service"
export const DATE_RANGES = [
  "Last 7 days",
  "Last 30 days",
  "Last 90 days",
  "All time",
] as const
export type DateRange = (typeof DATE_RANGES)[number]
export type Props = { data: WorkspaceData; q: string; range?: DateRange }
export type Row = WorkspaceData["rows"][number]
export type Meeting = Awaited<ReturnType<typeof getMeeting>>

export function filterRowsByRange(rows: Row[], range?: DateRange): Row[] {
  if (!range || range === "All time") return rows
  const days =
    range === "Last 7 days" ? 7 : range === "Last 30 days" ? 30 : 90
  const cutoff = Date.now() - days * 86_400_000
  return rows.filter((r) => {
    const ts = new Date(r.startedAt ?? r.createdAt).getTime()
    return Number.isFinite(ts) ? ts >= cutoff : true
  })
}

export const WORKSPACE_SYNC_EVENT = "ft:workspace-sync"

export function emitWorkspaceSync(key: string, value: unknown) {
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent(WORKSPACE_SYNC_EVENT, { detail: { key, value } })
  )
}
export function Panel({
  className,
  ...props
}: React.ComponentProps<typeof Card>) {
  return (
    <Card
      className={cn(
        "gap-4 rounded-[14px] border p-5 shadow-sm ring-0 sm:p-6",
        className
      )}
      {...props}
    />
  )
}
export function Heading({
  title,
  desc,
  children,
}: {
  title: string
  desc?: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-56">
        <CardTitle className="text-lg font-semibold">{title}</CardTitle>
        {desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}
      </div>
      {children}
    </div>
  )
}
export function Tag({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <Badge
      className={cn(
        "rounded-md bg-accent px-2 py-1 text-accent-foreground",
        className
      )}
    >
      {children}
    </Badge>
  )
}
export function Icon({ name }: { name: string }) {
  return (
    <span aria-hidden className="symbol">
      {name}
    </span>
  )
}
export function Action({
  label,
  id,
  primary = false,
}: {
  label: string
  id: string
  primary?: boolean
}) {
  const href =
    label === "Download PPT"
      ? "/api/meetings/" + id + "/document"
      : label === "Send Email"
        ? "/dashboard?view=email&meeting=" + id
        : label === "Choose template"
          ? "/dashboard?view=templates&meeting=" + id
          : "/meetings/" + id
  return (
    <Button
      nativeButton={false}
      render={<a href={href} />}
      variant={primary ? "default" : "outline"}
      className={primary ? "rounded-full" : "rounded-md text-[13px]"}
    >
      {label}
    </Button>
  )
}
export async function api(
  path: string,
  body?: object,
  method = body ? "POST" : "GET"
): Promise<{ meeting: Meeting }> {
  const response = await fetch("/api/meetings" + path, {
    method,
    headers:
      body instanceof FormData ? {} : { "Content-Type": "application/json" },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  })
  const text = await response.text()
  let parsed: { error?: string; meeting?: Meeting } | null = null
  if (text) {
    try {
      parsed = JSON.parse(text) as { error?: string; meeting?: Meeting }
    } catch {
      parsed = null
    }
  }
  if (!response.ok) {
    throw Error(
      parsed?.error ||
        (text && text.length < 200
          ? text
          : `Request failed (${response.status})`)
    )
  }
  return (parsed ?? {}) as { meeting: Meeting }
}
export function useTask() {
  const [busy, set] = useState(false)
  async function run(fn: () => Promise<void>) {
    if (busy) return
    set(true)
    try {
      await fn()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Request failed.")
    } finally {
      set(false)
    }
  }
  return { busy, run }
}
export function read<T>(user: string, key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback
  try {
    return (
      JSON.parse(
        localStorage.getItem("first-things:" + user + ":" + key) ?? "null"
      ) ?? fallback
    )
  } catch {
    return fallback
  }
}
export function save(user: string, key: string, value: unknown) {
  if (typeof window === "undefined") return
  localStorage.setItem(
    "first-things:" + user + ":" + key,
    JSON.stringify(value)
  )
}
export function useLocal<T>(user: string, key: string, initial: T) {
  const [value, set] = useState(initial)
  const initialRef = useRef(initial)

  useEffect(() => {
    initialRef.current = initial
  })

  useEffect(() => {
    const next = read(user, key, initialRef.current)
    queueMicrotask(() => set(next))
  }, [user, key])

  useEffect(() => {
    if (typeof window === "undefined") return
    const handler = (event: Event) => {
      const detail = (
        event as CustomEvent<{ key?: string; value?: unknown }>
      ).detail
      if (detail?.key === key) {
        set((detail.value as T) ?? read(user, key, initialRef.current))
      }
    }
    window.addEventListener(WORKSPACE_SYNC_EVENT, handler)
    return () => window.removeEventListener(WORKSPACE_SYNC_EVENT, handler)
  }, [user, key])

  return [
    value,
    (next: T) => {
      save(user, key, next)
      emitWorkspaceSync(key, next)
      set(next)
    },
  ] as const
}
export function Confirm({
  title,
  description,
  close,
  accept,
  children,
}: {
  title: string
  description: string
  close: () => void
  accept: () => Promise<void>
  children?: React.ReactNode
}) {
  const { busy, run } = useTask()
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <Button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await accept()
                close()
              })
            }
          >
            {busy ? "Working…" : "Confirm"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
