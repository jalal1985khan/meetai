"use client"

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
import type {
  ActionItem,
  AIRevision,
  Decision,
  EvidenceLink,
  Meeting,
  MeetingState,
  Participant,
  TranscriptSegment,
} from "@prisma/client"

type DetailMeeting = Meeting & {
  participants: Participant[]
  segments: TranscriptSegment[]
  decisions: Decision[]
  actionItems: ActionItem[]
  state: MeetingState | null
  evidenceLinks: EvidenceLink[]
  revisions: AIRevision[]
}

function toMarkdown(meeting: DetailMeeting) {
  const lines = [
    `# ${meeting.title}`,
    "",
    "## Summary",
    meeting.state?.summary || "_No summary. Transcript evidence was insufficient._",
    "",
    "## Decisions",
    meeting.decisions.length
      ? meeting.decisions.map((item) => `- ${item.title}: ${item.description}`).join("\n")
      : "_None_",
    "",
    "## Action items",
    meeting.actionItems.length
      ? meeting.actionItems.map((item) => `- ${item.task} (${item.status})`).join("\n")
      : "_None_",
  ]
  return lines.join("\n")
}

export function MeetingDetail({
  meeting,
  aiConfigured = true,
}: {
  meeting: DetailMeeting
  aiConfigured?: boolean
}) {
  const router = useRouter()
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const [generatingOutcomes, setGeneratingOutcomes] = useState(false)
  const [editingTitle, setEditingTitle] = useState(false)
  const [draftTitle, setDraftTitle] = useState(meeting.title)
  const [savingTitle, setSavingTitle] = useState(false)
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          {editingTitle ? (
            <form onSubmit={saveTitle} className="flex flex-wrap items-center gap-2">
              <Input
                autoFocus
                aria-label="Meeting title"
                className="min-w-56 max-w-xl text-xl font-medium"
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
              <h1 className="text-2xl font-medium tracking-tight">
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
          <p className="text-sm text-muted-foreground">{meeting.meetUrl}</p>
        </div>
        <Button variant="outline" onClick={copySummary}>
          Copy summary
        </Button>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Outcomes</CardTitle>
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
                    <li key={revision.id} className="rounded-md bg-muted/50 p-3">
                      <p className="mb-2 text-xs text-muted-foreground">
                        Version {revision.revisionNo} ·{" "}
                        {new Date(revision.createdAt).toLocaleString()}
                      </p>
                      <p className="whitespace-pre-wrap text-sm">{summary}</p>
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
