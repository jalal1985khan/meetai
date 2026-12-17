import { after, NextResponse } from "next/server"

import { jsonError, requireUser } from "@/lib/api"
import { transcribeWithElevenLabs } from "@/lib/elevenlabs/scribe"
import { logEvent } from "@/lib/logger"
import { saveEnhancedAudioSegment } from "@/lib/meetings/service"

export const maxDuration = 300
const MAX_AUDIO_BYTES = 10 * 1024 * 1024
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

    const contentLength = Number(request.headers.get("content-length"))
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: "Audio upload exceeds the 10 MB limit." }, { status: 413 })
    }

    let formData: FormData
    try {
      formData = await request.formData()
    } catch {
      return NextResponse.json({ error: "Invalid audio upload." }, { status: 400 })
    }
    const file = formData.get("file")
    const startAt = formData.get("startAt")
    const endAt = formData.get("endAt")
    const speakerLabel = formData.get("speakerLabel")

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing audio file." }, { status: 400 })
    }

    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({ error: "Audio upload exceeds the 10 MB limit." }, { status: 413 })
    }
    if (!SUPPORTED_AUDIO_TYPES.has(file.type.split(";")[0]?.trim() ?? "")) {
      return NextResponse.json({ error: "Use a WebM, MP4, Ogg, or WAV audio file." }, { status: 415 })
    }

    if (typeof startAt !== "string" || typeof endAt !== "string") {
      return NextResponse.json(
        { error: "Missing segment timestamps." },
        { status: 400 }
      )
    }
    const startTime = Date.parse(startAt)
    const endTime = Date.parse(endAt)
    if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime < startTime) {
      return NextResponse.json({ error: "Invalid segment timestamps." }, { status: 400 })
    }
    const safeSpeakerLabel =
      typeof speakerLabel === "string" && speakerLabel.trim()
        ? speakerLabel.trim().slice(0, 80)
        : "You"

    // Convert file to Buffer
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Call ElevenLabs Scribe STT
    const result = await transcribeWithElevenLabs(buffer, file.type || "audio/webm")

    if (!result.text) {
      return NextResponse.json({
        enhanced: false,
        message: "No speech detected in audio chunk.",
      })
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
