import { NextResponse } from "next/server"

import { runFinalSynthesis } from "@/lib/ai/orchestrator"
import { HttpError, jsonError, requireUser } from "@/lib/api"
import { getMeeting } from "@/lib/meetings/service"
import { isLlmConfigured } from "@/lib/providers/llm"

export const maxDuration = 300

type RouteContext = { params: Promise<{ id: string }> }

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { userId } = await requireUser()
    const { id } = await context.params
    const meeting = await getMeeting(userId, id)

    if (meeting.status !== "ready" && meeting.status !== "failed") {
      throw new HttpError(
        409,
        "Stop the meeting before generating final outcomes."
      )
    }
    if (meeting.segments.length === 0) {
      throw new HttpError(400, "There is no transcript to summarize yet.")
    }
    if (!isLlmConfigured()) {
      throw new HttpError(
        503,
        "Configure an AI provider before generating outcomes."
      )
    }
    const result = await runFinalSynthesis(id)
    if (!result.ok) {
      if (result.upstreamStatus === 429)
        throw new HttpError(
          429,
          "AI rate or usage limit reached. Wait a minute before retrying. Daily allowances reset at midnight UTC."
        )
      const errorMessage = getSynthesisErrorMessage(
        result.reason,
        result.upstreamStatus
      )
      const status =
        result.reason === "busy"
          ? 409
          : result.reason === "not_configured"
            ? 503
            : result.reason === "meeting_not_found"
              ? 404
              : result.reason === "no_transcript"
                ? 400
                : 502
      throw new HttpError(status, errorMessage)
    }

    const {autoExport}=await import("@/lib/google-docs")
    await autoExport(id,userId)
    return NextResponse.json({ generated: true })
  } catch (error) {
    return jsonError(error)
  }
}

function getSynthesisErrorMessage(
  reason:
    | "not_configured"
    | "busy"
    | "meeting_not_found"
    | "no_transcript"
    | "invalid_response"
    | "provider_error",
  upstreamStatus?: number
) {
  if (reason === "not_configured") {
    return "Configure an AI provider in the server environment, then try again."
  }
  if (reason === "busy") {
    return "AI notes are already being generated. Try again shortly."
  }
  if (reason === "meeting_not_found") {
    return "Meeting not found."
  }
  if (reason === "no_transcript") {
    return "This meeting has no transcript to summarize."
  }
  if (reason === "invalid_response") {
    return "The GPT provider returned notes in an unsupported format. Check the selected model, then retry."
  }
  if (upstreamStatus === 401 || upstreamStatus === 403) {
    return `The GPT provider rejected the API key or model access (HTTP ${upstreamStatus}). Check the configured key and model permissions.`
  }
  if (upstreamStatus === 402 || upstreamStatus === 429) {
    return `The GPT provider reported a billing or rate limit issue (HTTP ${upstreamStatus}). Check the provider account and retry later.`
  }
  if (upstreamStatus === 404) {
    return "The configured GPT model was not found by the provider. Check OPENAI_MODEL."
  }
  if (upstreamStatus && upstreamStatus >= 500) {
    return `The GPT provider is temporarily unavailable (HTTP ${upstreamStatus}). Try again shortly.`
  }
  if (upstreamStatus) {
    return `The GPT provider rejected the request (HTTP ${upstreamStatus}). Check OPENAI_MODEL and provider settings.`
  }
  return "The GPT provider request failed. Check API key, model, network access, and server logs, then retry."
}
