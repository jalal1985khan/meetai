import { NextResponse } from "next/server"

import { isAiProcessing, runFinalSynthesis } from "@/lib/ai/orchestrator"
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
      throw new HttpError(409, "Stop the meeting before generating final outcomes.")
    }
    if (meeting.segments.length === 0) {
      throw new HttpError(400, "There is no transcript to summarize yet.")
    }
    if (!isLlmConfigured()) {
      throw new HttpError(503, "Configure an AI provider before generating outcomes.")
    }
    if (isAiProcessing(id)) {
      throw new HttpError(409, "AI notes are already being generated. Try again shortly.")
    }

    const generated = await runFinalSynthesis(id)
    if (!generated) {
      throw new HttpError(
        502,
        "The AI could not generate outcomes from this transcript. Try again."
      )
    }

    return NextResponse.json({ generated: true })
  } catch (error) {
    return jsonError(error)
  }
}
