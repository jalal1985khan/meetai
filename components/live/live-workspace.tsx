"use client"

import { TabAudio } from "./tab-audio"
import { useRef, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { MicIcon } from "lucide-react"
import { ConsentDialog } from "@/components/live/consent-dialog"
import { NotesPane } from "@/components/live/notes-pane"
import { StatusBar } from "@/components/live/status-bar"
import { TranscriptPane } from "@/components/live/transcript-pane"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useBrowserStt } from "@/hooks/use-browser-stt"
import { useElevenLabsAudio } from "@/hooks/use-elevenlabs-audio"
import {
  preferenceFromMeetingLanguage,
  type LanguagePreference,
} from "@/lib/meetings/languages"
import type {
  ActionItem,
  Decision,
  EvidenceLink,
  Meeting,
  MeetingState,
  MeetingStatus,
  Participant,
  TranscriptSegment,
} from "@prisma/client"

type LiveMeeting = Meeting & {
  participants: Participant[]
  segments: TranscriptSegment[]
  decisions: Decision[]
  actionItems: ActionItem[]
  state: MeetingState | null
  evidenceLinks: EvidenceLink[]
}

type NotesSnapshot = {
  configured: boolean
  processing: boolean
  meetingStatus?: MeetingStatus
  state: MeetingState | null
  decisions: Decision[]
  actionItems: ActionItem[]
  evidenceLinks: Pick<
    EvidenceLink,
    "entityType" | "entityId" | "transcriptSegmentId"
  >[]
}

export function LiveWorkspace({
  meeting,
  speakerName,
  aiConfigured = true,
}: {
  meeting: LiveMeeting
  speakerName: string
  aiConfigured?: boolean
}) {
  const router = useRouter()
  const needsConsent = meeting.status === "awaiting_consent"
  const [status, setStatus] = useState<MeetingStatus>(meeting.status)
  const [health, setHealth] = useState(meeting.health)
  const [languagePreference, setLanguagePreference] =
    useState<LanguagePreference>(() =>
      preferenceFromMeetingLanguage(meeting.language)
    )

  const [notes, setNotes] = useState<NotesSnapshot>({
    configured: aiConfigured,
    processing: false,
    meetingStatus: meeting.status,
    state: meeting.state,
    decisions: meeting.decisions,
    actionItems: meeting.actionItems,
    evidenceLinks: meeting.evidenceLinks,
  })
  const [highlightId, setHighlightId] = useState<string | null>(null)

  const [snapshot, setSnapshot] = useState(meeting)
  if (
    snapshot.status !== meeting.status ||
    snapshot.health !== meeting.health
  ) {
    setSnapshot(meeting)
    setStatus(meeting.status)
    setHealth(meeting.health)
  }

  useEffect(() => {
    if (status === "ready") {
      router.refresh()
    }
  }, [router, status])

  useEffect(() => {
    let cancelled = false
    async function pullNotes() {
      const response = await fetch(`/api/meetings/${meeting.id}/notes`)
      if (!response.ok) {
        return
      }
      const payload = (await response.json()) as NotesSnapshot
      if (!cancelled) {
        setNotes({
          configured: payload.configured,
          processing: payload.processing,
          meetingStatus: payload.meetingStatus,
          state: payload.state,
          decisions: payload.decisions ?? [],
          actionItems: payload.actionItems ?? [],
          evidenceLinks: payload.evidenceLinks ?? [],
        })
        if (
          payload.meetingStatus === "finalizing" ||
          payload.meetingStatus === "stopping"
        ) {
          setStatus(payload.meetingStatus)
        }
        if (payload.meetingStatus === "ready") {
          setStatus("ready")
        }
      }
    }
    void pullNotes()
    const timer = window.setInterval(() => {
      void pullNotes()
    }, 3000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [meeting.id])

  useEffect(() => {
    if (!highlightId) {
      return
    }
    document
      .getElementById(`segment-${highlightId}`)
      ?.scrollIntoView({ block: "center" })
  }, [highlightId])

  const sttActive = status === "live" || status === "degraded"
  const [permissionDismissed, setPermissionDismissed] = useState(false)
  const [enhancedSegments, setEnhancedSegments] = useState<TranscriptSegment[]>(
    []
  )

  const stt = useBrowserStt({
    meetingId: meeting.id,
    speakerLabel: speakerName || "You",
    languagePreference,
    active: sttActive,
    initialSegments: meeting.segments,
    onLanguageResolved: (next) => {
      void fetch(`/api/meetings/${meeting.id}/language`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: next }),
      })
    },
  })

  const elevenLabs = useElevenLabsAudio({
    meetingId: meeting.id,
    speakerLabel: speakerName || "You",
    active: sttActive && stt.listening,
    onSegmentEnhanced: (segment) => {
      setEnhancedSegments((curr) => {
        const filtered = curr.filter(
          (s) => s.id !== segment.id && s.seq !== segment.seq
        )
        return [...filtered, segment]
      })
    },
  })

  const handleStartCapture = () => {
    stt.start()
    void elevenLabs.start()
  }

  const segments = useMemo(() => {
    const byId = new Map<string, TranscriptSegment>()
    for (const segment of meeting.segments) {
      byId.set(segment.id, segment)
    }
    for (const segment of stt.segments) {
      byId.set(segment.id, segment)
    }
    for (const segment of enhancedSegments) {
      byId.set(segment.id, segment)
    }
    return [...byId.values()].sort(
      (a, b) => +new Date(a.startAt) - +new Date(b.startAt) || a.seq - b.seq
    )
  }, [meeting.segments, stt.segments, enhancedSegments])

  const finishTab = useRef<null | (() => Promise<void>)>(null)
  const [remote, setRemote] = useState<Participant[]>([])
  const participants = [...meeting.participants, ...remote]

  const displayHealth = stt.listening ? "connected" : health

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ConsentDialog
        meetingId={meeting.id}
        sourceMode={meeting.sourceMode}
        open={needsConsent}
      />
      <Dialog
        open={sttActive && !stt.listening && !permissionDismissed}
        onOpenChange={(open) => {
          if (!open) setPermissionDismissed(true)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <MicIcon className="size-5" />
            </div>
            <DialogTitle>Microphone permission required</DialogTitle>
            <DialogDescription>
              Allow microphone access to start real-time live transcription.
              Browser STT provides instant text while ElevenLabs Scribe enhances
              accuracy in parallel.
            </DialogDescription>
          </DialogHeader>
          {stt.error ? (
            <Alert variant="destructive">
              <AlertTitle>Permission or audio issue</AlertTitle>
              <AlertDescription>{stt.error}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPermissionDismissed(true)}
            >
              Not now
            </Button>
            <Button
              type="button"
              onClick={handleStartCapture}
              disabled={stt.unsupported}
              className="gap-2"
            >
              <MicIcon className="size-4" />
              <span>Start microphone</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {sttActive && (
        <TabAudio
          id={meeting.id}
          finishRef={finishTab}
          receive={(items, people) => {
            setRemote(people)
            setEnhancedSegments((prev) => [...prev, ...items])
          }}
        />
      )}
      {sttActive && !stt.listening ? (
        <div className="px-4 pt-3">
          <Alert>
            <AlertTitle>Start live transcription</AlertTitle>
            <AlertDescription>
              Click start and allow the microphone. Browser STT provides instant
              live text while ElevenLabs Scribe enhances accuracy in parallel.
            </AlertDescription>
          </Alert>
          <div className="pt-3">
            <Button onClick={handleStartCapture} disabled={stt.unsupported}>
              Start microphone
            </Button>
          </div>
        </div>
      ) : null}
      {stt.error ? (
        <div className="px-4 pt-3">
          <Alert variant="destructive">
            <AlertTitle>Transcription issue</AlertTitle>
            <AlertDescription>{stt.error}</AlertDescription>
          </Alert>
        </div>
      ) : null}
      <div className="hidden min-h-0 flex-1 overflow-hidden md:flex">
        <ResizablePanelGroup orientation="horizontal" className="min-h-0">
          <ResizablePanel defaultSize={55} minSize={35} className="min-h-0 overflow-hidden">
            <TranscriptPane
              segments={segments}
              participants={participants}
              startedAt={meeting.startedAt}
              interim={stt.interim}
              listening={stt.listening}
              speakerFallback={speakerName || "You"}
              highlightId={highlightId}
            />
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel defaultSize={45} minSize={30} className="min-h-0 overflow-hidden">
            <NotesPane
              state={notes.state}
              decisions={notes.decisions}
              actionItems={notes.actionItems}
              evidenceLinks={notes.evidenceLinks}
              configured={notes.configured}
              processing={notes.processing}
              onJumpToEvidence={setHighlightId}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
      <div className="flex min-h-0 flex-1 flex-col md:hidden">
        <Tabs defaultValue="notes" className="flex min-h-0 flex-1">
          <div className="px-4 pt-3">
            <TabsList>
              <TabsTrigger value="notes">Notes</TabsTrigger>
              <TabsTrigger value="transcript">Transcript</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="notes" className="min-h-0">
            <NotesPane
              state={notes.state}
              decisions={notes.decisions}
              actionItems={notes.actionItems}
              evidenceLinks={notes.evidenceLinks}
              configured={notes.configured}
              processing={notes.processing}
              onJumpToEvidence={setHighlightId}
            />
          </TabsContent>
          <TabsContent value="transcript" className="min-h-0">
            <TranscriptPane
              segments={segments}
              participants={participants}
              startedAt={meeting.startedAt}
              interim={stt.interim}
              listening={stt.listening}
              speakerFallback={speakerName || "You"}
              highlightId={highlightId}
            />
          </TabsContent>
        </Tabs>
      </div>
      <StatusBar
        beforeEnd={async () => {
          await finishTab.current?.()
        }}
        meetingId={meeting.id}
        status={status}
        sourceMode={meeting.sourceMode}
        health={displayHealth}
        languagePreference={languagePreference}
        detectedLanguage={stt.resolvedLanguage}
        elevenLabsActive={stt.listening}
        elevenLabsEnhancing={elevenLabs.isEnhancing}
        onLanguagePreference={(next) => {
          setLanguagePreference(next)
          void fetch(`/api/meetings/${meeting.id}/language`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ language: next }),
          })
        }}
        onStatus={(next) => {
          setStatus(next.status)
          setHealth(next.health)
          if (
            next.status === "paused" ||
            next.status === "stopping" ||
            next.status === "finalizing" ||
            next.status === "ready"
          ) {
            stt.stop()
            elevenLabs.stop()
          }
          if (next.status === "ready") {
            router.refresh()
          }
        }}
      />
    </div>
  )
}
