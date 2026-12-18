import { reserve } from "@/lib/ai/budget"
import { after, NextResponse } from "next/server"

import { jsonError, requireUser } from "@/lib/api"
import { transcribeWithElevenLabs } from "@/lib/elevenlabs/scribe"
import { logEvent } from "@/lib/logger"
import { prisma } from "@/lib/db"
import {
  appendFinalSegment,
  saveEnhancedAudioSegment,
} from "@/lib/meetings/service"

export const maxDuration = 300
const MAX_AUDIO_BYTES = 1024 * 1024
const MAX_REQUEST_BYTES = MAX_AUDIO_BYTES + 64 * 1024
const SUPPORTED_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
])

type RouteContext = { params: Promise<{ id: string }> }

export async function POST(request: Request, context: RouteContext) {
  try {
    const { userId } = await requireUser()
    const { id } = await context.params

    const active = await prisma.meeting.findFirst({
      where: { id, userId, status: { in: ["live", "degraded"] } },
      select: { id: true },
    })
    if (!active)
      return NextResponse.json({ error: "No active meeting" }, { status: 409 })
    const contentLength = Number(request.headers.get("content-length"))
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        { error: "Audio upload exceeds the 10 MB limit." },
        { status: 413 }
      )
    }

    let formData: FormData
    try {
      formData = await request.formData()
    } catch {
      return NextResponse.json(
        { error: "Invalid audio upload." },
        { status: 400 }
      )
    }
    const file = formData.get("file")
    const startAt = formData.get("startAt")
    const endAt = formData.get("endAt")
    const speakerLabel = formData.get("speakerLabel")

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Missing audio file." },
        { status: 400 }
      )
    }

    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio upload exceeds the 10 MB limit." },
        { status: 413 }
      )
    }
    if (!SUPPORTED_AUDIO_TYPES.has(file.type.split(";")[0]?.trim() ?? "")) {
      return NextResponse.json(
        { error: "Use a WebM, MP4, Ogg, or WAV audio file." },
        { status: 415 }
      )
    }

    if (typeof startAt !== "string" || typeof endAt !== "string") {
      return NextResponse.json(
        { error: "Missing segment timestamps." },
        { status: 400 }
      )
    }
    const startTime = Date.parse(startAt)
    const endTime = Date.parse(endAt)
    if (
      !Number.isFinite(startTime) ||
      !Number.isFinite(endTime) ||
      endTime < startTime
    ) {
      return NextResponse.json(
        { error: "Invalid segment timestamps." },
        { status: 400 }
      )
    }
    const safeSpeakerLabel =
      typeof speakerLabel === "string" && speakerLabel.trim()
        ? speakerLabel.trim().slice(0, 80)
        : "You"

    // Convert file to Buffer
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Call ElevenLabs Scribe STT
    const tab = formData.get("tab") === "1"
    await reserve(userId, id, "audio", file.size)
    const result = await transcribeWithElevenLabs(
      buffer,
      file.type || "audio/webm",
      tab
    )

    if (!result.text) {
      return NextResponse.json({
        enhanced: false,
        message: "No speech detected in audio chunk.",
      })
    }

    if (tab) {
      const turns: {
        label: string
        text: string
        start: number
        end: number
      }[] = []
      for (const word of result.words ?? []) {
        if (word.type !== "word") continue
        const label =
          "Remote " + (word.speaker_id ?? "speaker").replace("_", " ")
        const last = turns.at(-1)
        if (last?.label === label) {
          last.text += " " + word.text
          last.end = word.end
        } else
          turns.push({
            label,
            text: word.text,
            start: word.start,
            end: word.end,
          })
      }
      if (!turns.length)
        turns.push({
          label: "Remote speaker",
          text: result.text,
          start: 0,
          end: (endTime - startTime) / 1000,
        })
      const segments = []
      for (const turn of turns) {
        const segment = await appendFinalSegment(
          userId,
          id,
          {
            speakerLabel: turn.label,
            text: turn.text,
            startAt: new Date(startTime + turn.start * 1000).toISOString(),
            endAt: new Date(startTime + turn.end * 1000).toISOString(),
          },
          result.languageCode
        )
        if (segment) segments.push(segment)
      }
      const participants = await prisma.participant.findMany({
        where: { meetingId: id },
      })
      const { scheduleLiveExtract } = await import("@/lib/ai/orchestrator")
      after(() => scheduleLiveExtract(id))
      return NextResponse.json({ segments, participants })
    }
    // Save/update segment in database
    const segment = await saveEnhancedAudioSegment(userId, id, {
      text: result.text,
      startAt,
      endAt,
      speakerLabel: safeSpeakerLabel,
      language: result.languageCode,
    })

    if (segment) {
      const { scheduleLiveExtract } = await import("@/lib/ai/orchestrator")
      after(() => scheduleLiveExtract(id))
    }

    logEvent("stt", "elevenlabs_segment_enhanced")

    return NextResponse.json({
      enhanced: true,
      segment,
      transcriptionId: result.transcriptionId,
    })
  } catch (error) {
    logEvent("stt", "elevenlabs_enhancement_failed")
    return jsonError(error)
  }
}
