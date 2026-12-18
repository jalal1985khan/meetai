"use client"

import { Review } from "./review"
import { useRouter } from "next/navigation"
import { useEffect, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { CheckIcon, PencilIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { MeetingStatusBadge } from "@/components/meetings/meeting-status-badge"
import { SourceModeBadge } from "@/components/meetings/source-mode-badge"
import { NotesPane } from "@/components/live/notes-pane"
import { TranscriptPane } from "@/components/live/transcript-pane"
import { Input } from "@/components/ui/input"
import { toMarkdown, type DetailMeeting } from "@/lib/minutes"
export function MeetingDetail({
  meeting,
  aiConfigured = true,
  docsConnected = false,
}: {
  meeting: DetailMeeting
  aiConfigured?: boolean
  docsConnected?: boolean
}) {
  const router = useRouter()
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const [generatingOutcomes, setGeneratingOutcomes] = useState(false)
  const [editingTitle, setEditingTitle] = useState(false)
  const [draftTitle, setDraftTitle] = useState(meeting.title)
  const [savingTitle, setSavingTitle] = useState(false)
  const missingFinal =
    meeting.segments.length > 0 &&
    !meeting.revisions.some(
      (r) =>
        r.promptVersion.startsWith("final-synthesis") &&
        typeof r.outputJson === "object" &&
        r.outputJson !== null &&
        "summary" in r.outputJson &&
        r.outputJson.summary
    ) &&
    !meeting.document?.approvedAt
  const summaryHistory = meeting.revisions.flatMap((revision) => {
    const output = revision.outputJson
    if (
      typeof output === "object" &&
      output !== null &&
      "summary" in output &&
      typeof output.summary === "string" &&
      output.summary.trim()
    ) {
      return [{ revision, summary: output.summary }]
    }
    return []
  })

  useEffect(() => {
    if (!highlightId) {
      return
    }
    document
      .getElementById(`segment-${highlightId}`)
      ?.scrollIntoView({ block: "center" })
  }, [highlightId])

  async function copySummary() {
    await navigator.clipboard.writeText(toMarkdown(meeting))
    toast.success("Summary copied")
  }

  async function generateOutcomes() {
    setGeneratingOutcomes(true)
    try {
      const response = await fetch(`/api/meetings/${meeting.id}/summarize`, {
        method: "POST",
      })
      const payload = (await response.json()) as { error?: string }
      if (!response.ok) {
        toast.error(payload.error ?? "Could not generate meeting outcomes.")
        return
      }
      toast.success("Outcomes generated from the transcript")
      router.refresh()
    } catch {
      toast.error("Could not reach the server. Try again.")
    } finally {
      setGeneratingOutcomes(false)
    }
  }

  async function saveTitle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSavingTitle(true)
    try {
      const response = await fetch(`/api/meetings/${meeting.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: draftTitle }),
      })
      const payload = (await response.json()) as { error?: string }
      if (!response.ok) {
        toast.error(payload.error ?? "Could not rename the meeting.")
        return
      }
      setEditingTitle(false)
      toast.success("Meeting renamed")
      router.refresh()
    } catch {
      toast.error("Could not reach the server. Try again.")
    } finally {
      setSavingTitle(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          {editingTitle ? (
            <form
              onSubmit={saveTitle}
              className="flex flex-wrap items-center gap-2"
            >
              <Input
                autoFocus
                aria-label="Meeting title"
                className="max-w-xl min-w-56 text-xl font-medium"
                maxLength={120}
                value={draftTitle}
                onChange={(event) => setDraftTitle(event.target.value)}
                disabled={savingTitle}
              />
              <Button type="submit" size="sm" disabled={savingTitle}>
                <CheckIcon data-icon="inline-start" />
                Save
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Cancel renaming"
                title="Cancel"
                disabled={savingTitle}
                onClick={() => {
                  setDraftTitle(meeting.title)
                  setEditingTitle(false)
                }}
              >
                <XIcon />
              </Button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-medium tracking-tight [overflow-wrap:anywhere]">
                {meeting.title}
              </h1>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Rename meeting"
                title="Rename meeting"
                onClick={() => {
                  setDraftTitle(meeting.title)
                  setEditingTitle(true)
                }}
              >
                <PencilIcon />
              </Button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <MeetingStatusBadge status={meeting.status} />
            <SourceModeBadge sourceMode={meeting.sourceMode} />
          </div>
          <p className="text-sm [overflow-wrap:anywhere] text-muted-foreground">
            {meeting.sourceMode === "manual_import"
              ? "Uploaded recording"
              : meeting.meetUrl}
          </p>
        </div>
        <a
          className="text-sm underline"
          download="raw-transcript.txt"
          href={
            "data:text/plain;charset=utf-8," +
            encodeURIComponent(
              meeting.segments
                .map(
                  (s) =>
                    new Date(s.startAt).toISOString() +
                    "  " +
                    (meeting.participants.find((p) => p.id === s.participantId)
                      ?.displayName ?? "Speaker") +
                    "  " +
                    (s.rawText ?? s.text)
                )
                .join("\n")
            )
          }
        >
          Download raw transcript
        </a>
        <Button variant="outline" onClick={copySummary}>
          Copy summary
        </Button>
      </div>
      {missingFinal && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FDF3DC] p-4 text-sm text-[#7A4E0B]"
        >
          <p>
            {aiConfigured
              ? "Final minutes are missing. Your transcript is saved."
              : "AI is off. Review your transcript and write minutes manually."}
          </p>
          {aiConfigured && (
            <Button onClick={generateOutcomes} disabled={generatingOutcomes}>
              {generatingOutcomes ? "Generating…" : "Generate final minutes"}
            </Button>
          )}
        </div>
      )}
      <Review
        docsConnected={docsConnected}
        key={meeting.id + ":" + meeting.document?.version}
        id={meeting.id}
        initial={toMarkdown(meeting)}
        doc={meeting.document}
        preferredTemplate={meeting.template}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Outcomes</CardTitle>
              {!missingFinal && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={generateOutcomes}
                  disabled={
                    generatingOutcomes ||
                    !aiConfigured ||
                    meeting.segments.length === 0
                  }
                  title={
                    !aiConfigured
                      ? "Configure an AI provider to generate outcomes."
                      : meeting.segments.length === 0
                        ? "A transcript is required to generate outcomes."
                        : undefined
                  }
                >
                  {generatingOutcomes
                    ? "Generating…"
                    : meeting.state?.summary
                      ? "Regenerate outcomes"
                      : "Generate outcomes"}
                </Button>
              )}
            </div>
            <CardDescription>
              Decisions and actions are suggestions until you confirm them.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NotesPane
              state={meeting.state}
              decisions={meeting.decisions}
              actionItems={meeting.actionItems}
              evidenceLinks={meeting.evidenceLinks}
              completed
              processing={generatingOutcomes}
              configured={aiConfigured}
              onJumpToEvidence={setHighlightId}
            />
            {summaryHistory.length > 0 ? (
              <details className="mt-5 border-t pt-4">
                <summary className="cursor-pointer text-sm font-medium">
                  Summary history ({summaryHistory.length} saved versions)
                </summary>
                <ol className="mt-3 flex flex-col gap-4">
                  {summaryHistory.map(({ revision, summary }) => (
                    <li
                      key={revision.id}
                      className="rounded-md bg-muted/50 p-3"
                    >
                      <p className="mb-2 text-xs text-muted-foreground">
                        Version {revision.revisionNo} ·{" "}
                        {new Date(revision.createdAt).toLocaleString()}
                      </p>
                      <p className="text-sm whitespace-pre-wrap">{summary}</p>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Transcript</CardTitle>
            <CardDescription>Evidence base for this meeting.</CardDescription>
          </CardHeader>
          <CardContent className="h-[32rem]">
            <TranscriptPane
              editableMeetingId={
                meeting.document?.approvedAt ? undefined : meeting.id
              }
              segments={meeting.segments}
              participants={meeting.participants}
              startedAt={meeting.startedAt}
              highlightId={highlightId}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
