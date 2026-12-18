import { NextResponse } from "next/server"
import { z } from "zod"

import { HttpError, jsonError, requireUser } from "@/lib/api"
import { reserve } from "@/lib/ai/budget"
import { prisma } from "@/lib/db"
import { logEvent } from "@/lib/logger"
import { getLlmProvider, isLlmConfigured } from "@/lib/providers/llm"

const requestSchema = z.object({
  message: z.string().trim().min(1, "Enter a message.").max(1000),
  meetingId: z.string().min(1).optional(),
})

const llmResponseSchema = z.object({
  reply: z.string().trim().min(1),
  matchedMeetingId: z.string().optional(),
})

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "are",
  "but",
  "not",
  "you",
  "all",
  "can",
  "had",
  "her",
  "was",
  "one",
  "our",
  "out",
  "has",
  "have",
  "what",
  "when",
  "where",
  "which",
  "who",
  "why",
  "how",
  "with",
  "from",
  "this",
  "that",
  "they",
  "them",
  "been",
  "will",
  "would",
  "could",
  "should",
  "about",
  "into",
  "your",
  "some",
  "summary",
  "summarize",
  "meeting",
  "meetings",
  "call",
  "calls",
  "status",
  "latest",
  "recent",
  "decisions",
  "decision",
  "action",
  "actions",
  "items",
  "item",
  "transcript",
  "slides",
  "slide",
  "deck",
  "decks",
  "ppt",
  "pptx",
  "template",
  "templates",
  "email",
  "mom",
])

async function loadUserMeetings(userId: string) {
  return prisma.meeting.findMany({
    where: { userId, status: { not: "deleted" } },
    orderBy: { createdAt: "desc" },
    take: 25,
    include: {
      state: true,
      decisions: { orderBy: { createdAt: "asc" } },
      actionItems: { orderBy: { createdAt: "asc" } },
      document: { omit: { deck: true } },
      participants: true,
      segments: {
        where: { isFinal: true },
        orderBy: [{ startAt: "desc" }, { seq: "desc" }],
        take: 30,
      },
    },
  })
}

type CopilotMeeting = Awaited<ReturnType<typeof loadUserMeetings>>[number]

function meetingStage(m: CopilotMeeting) {
  if (m.document?.lockedAt) return "PPT Saved"
  if (!["ready", "failed"].includes(m.status)) {
    return m.status === "awaiting_consent" ? "Pending" : "In progress"
  }
  if (m.document?.approvedAt) return "Template Lock"
  return "Doc Review"
}

function queryTokens(message: string) {
  return Array.from(
    new Set(
      message
        .toLowerCase()
        .split(/[^a-z0-9]+/i)
        .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
    )
  )
}

function matchMeeting(
  meetings: CopilotMeeting[],
  message: string,
  explicitMeetingId?: string
): CopilotMeeting | undefined {
  if (meetings.length === 0) return undefined
  const lower = message.toLowerCase()
  const tokens = queryTokens(message)

  let best: { meeting: CopilotMeeting; score: number } | null = null
  for (const m of meetings) {
    let score = 0
    const titleLower = m.title.toLowerCase()
    if (titleLower.length >= 3 && lower.includes(titleLower)) {
      score += 12
    }
    for (const token of tokens) {
      if (titleLower.includes(token)) score += 4
      if (m.state?.summary?.toLowerCase().includes(token)) score += 2
      if (m.document?.body?.toLowerCase().includes(token)) score += 2
      if (
        m.decisions.some(
          (d) =>
            d.title.toLowerCase().includes(token) ||
            d.description.toLowerCase().includes(token)
        )
      ) {
        score += 2
      }
      if (m.actionItems.some((a) => a.task.toLowerCase().includes(token))) {
        score += 2
      }
      if (m.segments.some((s) => s.text.toLowerCase().includes(token))) {
        score += 1
      }
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { meeting: m, score }
    }
  }

  if (best) return best.meeting
  if (explicitMeetingId) {
    const explicit = meetings.find((m) => m.id === explicitMeetingId)
    if (explicit) return explicit
  }
  return meetings[0]
}

function deriveNavigation(
  m: CopilotMeeting | undefined,
  message: string
): { suggestedHref?: string; suggestedLabel?: string } {
  if (!m) return {}
  const stage = meetingStage(m)
  if (stage === "PPT Saved") {
    if (/\b(decks?|all|list|email|send)\b/i.test(message)) {
      return {
        suggestedHref: "/dashboard?view=decks",
        suggestedLabel: "Open Review Docs & PPTs",
      }
    }
    return {
      suggestedHref: `/api/meetings/${m.id}/document`,
      suggestedLabel: "Download PPTX",
    }
  }
  if (stage === "Template Lock") {
    return {
      suggestedHref: `/dashboard?view=templates&meeting=${m.id}`,
      suggestedLabel: "Choose template",
    }
  }
  if (stage === "Doc Review") {
    return {
      suggestedHref: `/meetings/${m.id}#review`,
      suggestedLabel: "Review Google Doc",
    }
  }
  return {
    suggestedHref: `/meetings/${m.id}`,
    suggestedLabel: "Open meeting",
  }
}

function deterministicRespond(
  meetings: CopilotMeeting[],
  message: string,
  explicitMeetingId?: string
): {
  reply: string
  matchedMeetingId?: string
  suggestedHref?: string
  suggestedLabel?: string
} {
  if (meetings.length === 0) {
    return {
      reply:
        "You don't have any meetings recorded yet. Paste a meeting link or upload a recording to capture a transcript, MOM, and slides.",
      suggestedHref: "/dashboard",
      suggestedLabel: "Start a meeting",
    }
  }

  const target = matchMeeting(meetings, message, explicitMeetingId) ?? meetings[0]
  const stage = meetingStage(target)
  const tokens = queryTokens(message)

  // 1. Transcript / search intent
  if (/\b(transcript|said|quote|mention|search|find|spoke|speaker)\b/i.test(message)) {
    const matches: Array<{
      meeting: CopilotMeeting
      speaker: string
      text: string
      hits: number
    }> = []

    for (const m of meetings) {
      const nameById = new Map(
        m.participants.map((p) => [p.id, p.displayName])
      )
      for (const seg of [...m.segments].reverse()) {
        const lowerText = seg.text.toLowerCase()
        const hits =
          tokens.length === 0
            ? m.id === target.id
              ? 1
              : 0
            : tokens.filter((t) => lowerText.includes(t)).length
        if (hits > 0) {
          matches.push({
            meeting: m,
            speaker: seg.participantId
              ? (nameById.get(seg.participantId) ?? "Speaker")
              : "Speaker",
            text: seg.text,
            hits,
          })
        }
      }
    }

    matches.sort((a, b) => b.hits - a.hits)
    const topMatches = matches.slice(0, 3)

    if (topMatches.length > 0) {
      const primary = topMatches[0].meeting
      const lines = topMatches.map(
        (hit) =>
          `• [${hit.meeting.title}] ${hit.speaker}: "${hit.text.slice(0, 160)}${hit.text.length > 160 ? "…" : ""}"`
      )
      return {
        reply: `Found ${matches.length} matching transcript snippet${matches.length === 1 ? "" : "s"}:\n${lines.join("\n")}`,
        matchedMeetingId: primary.id,
        suggestedHref: `/meetings/${primary.id}`,
        suggestedLabel: "Open transcript",
      }
    }

    const fallbackSegs = [...target.segments].reverse().slice(-3)
    if (fallbackSegs.length > 0) {
      const nameById = new Map(
        target.participants.map((p) => [p.id, p.displayName])
      )
      const snippet = fallbackSegs
        .map(
          (s) =>
            `• ${s.participantId ? (nameById.get(s.participantId) ?? "Speaker") : "Speaker"}: "${s.text.slice(0, 140)}${s.text.length > 140 ? "…" : ""}"`
        )
        .join("\n")
      return {
        reply: `No exact keyword matches found. Latest transcript lines from "${target.title}":\n${snippet}`,
        matchedMeetingId: target.id,
        suggestedHref: `/meetings/${target.id}`,
        suggestedLabel: "Open transcript",
      }
    }

    return {
      reply: `"${target.title}" is in ${stage} and has no saved transcript segments yet.`,
      matchedMeetingId: target.id,
      suggestedHref: `/meetings/${target.id}`,
      suggestedLabel: "Open meeting",
    }
  }

  // 2. Decisions / Action items intent
  if (
    /\b(decision|decide|agreed|action|task|todo|follow[- ]?up|owner|assign)\b/i.test(
      message
    )
  ) {
    const nameById = new Map(
      target.participants.map((p) => [p.id, p.displayName])
    )
    const parts: string[] = [
      `"${target.title}" (${stage}) has ${target.decisions.length} decision${target.decisions.length === 1 ? "" : "s"} and ${target.actionItems.length} action item${target.actionItems.length === 1 ? "" : "s"}.`,
    ]
    if (target.decisions.length > 0) {
      parts.push(
        "Decisions: " +
          target.decisions
            .slice(0, 4)
            .map((d) => `${d.title} (${d.status})`)
            .join("; ")
      )
    }
    if (target.actionItems.length > 0) {
      parts.push(
        "Actions: " +
          target.actionItems
            .slice(0, 4)
            .map((a) => {
              const owner = a.ownerParticipantId
                ? nameById.get(a.ownerParticipantId)
                : undefined
              return `${a.task} (${a.status}${owner ? `, ${owner}` : ""})`
            })
            .join("; ")
      )
    }
    if (target.decisions.length === 0 && target.actionItems.length === 0) {
      parts.push(
        target.segments.length > 0
          ? "Generate or review outcomes in the meeting detail view to extract decisions and action items."
          : "Record or upload transcript audio first to extract decisions and action items."
      )
    }
    return {
      reply: parts.join("\n"),
      matchedMeetingId: target.id,
      ...deriveNavigation(target, message),
    }
  }

  // 3. Slide / Template / Deck / Email intent
  if (
    /\b(slide|deck|ppt|pptx|powerpoint|template|canvas|email|send|export)\b/i.test(
      message
    )
  ) {
    const lockReady = meetings.filter(
      (m) => meetingStage(m) === "Template Lock"
    )
    const savedDecks = meetings.filter((m) => meetingStage(m) === "PPT Saved")

    if (stage === "Template Lock" || (lockReady.length > 0 && stage !== "PPT Saved")) {
      const m = stage === "Template Lock" ? target : lockReady[0]
      return {
        reply: `"${m.title}" is approved and ready in Template Lock (${m.template ?? "select a template"}). Lock a template to build the PPTX deck in Canvas.`,
        matchedMeetingId: m.id,
        suggestedHref: `/dashboard?view=templates&meeting=${m.id}`,
        suggestedLabel: "Choose template",
      }
    }

    if (stage === "PPT Saved" || savedDecks.length > 0) {
      const m = stage === "PPT Saved" ? target : savedDecks[0]
      return {
        reply: `${savedDecks.length} presentation${savedDecks.length === 1 ? " is" : "s are"} saved (${savedDecks
          .slice(0, 3)
          .map((d) => `"${d.title}" · ${d.document?.template ?? "Deck"}`)
          .join(", ")}). You can download the PPTX or send it via email.`,
        matchedMeetingId: m.id,
        ...deriveNavigation(m, message),
      }
    }

    return {
      reply: `"${target.title}" is currently in ${stage}${target.template ? ` (preferred template: ${target.template})` : ""}. Approve its minutes first to unlock template selection and Canvas PPT build.`,
      matchedMeetingId: target.id,
      ...deriveNavigation(target, message),
    }
  }

  // 4. Summary / MOM / Status / General intent
  const summarySource =
    target.state?.summary?.trim() || target.document?.body?.trim() || ""
  const excerpt = summarySource
    ? summarySource.slice(0, 320) + (summarySource.length > 320 ? "…" : "")
    : null
  const speakerCount = target.participants.length
  const templateText = target.document?.lockedAt && target.document?.template
    ? `${target.document.template} (Locked)`
    : target.template
      ? `${target.template} (Selected)`
      : "Pending Template Lock"

  const lines = [
    `"${target.title}" is in ${stage} (${speakerCount} ${speakerCount === 1 ? "speaker" : "speakers"}, ${templateText}).`,
  ]
  if (excerpt) {
    lines.push(`Summary: ${excerpt}`)
  } else {
    lines.push(
      `No summary saved yet (${target.segments.length} transcript segment${target.segments.length === 1 ? "" : "s"}, ${target.decisions.length} decisions, ${target.actionItems.length} action items).`
    )
  }

  return {
    reply: lines.join(" "),
    matchedMeetingId: target.id,
    ...deriveNavigation(target, message),
  }
}

export async function POST(request: Request) {
  try {
    const { userId } = await requireUser()

    let rawBody: unknown
    try {
      rawBody = await request.json()
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      )
    }

    const parsed = requestSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid copilot request." },
        { status: 400 }
      )
    }

    const { message, meetingId } = parsed.data
    const meetings = await loadUserMeetings(userId)
    const matched = matchMeeting(meetings, message, meetingId)

    if (isLlmConfigured() && meetings.length > 0) {
      const systemPrompt = [
        "You are MeetAI Copilot, an assistant grounded strictly in the user's meeting records.",
        "Answer concisely and accurately using ONLY the provided meetings, summaries, decisions, action items, and transcript snippets.",
        "Do not invent meetings, speakers, decisions, action items, or URLs.",
        'Respond strictly as JSON: {"reply": string, "matchedMeetingId"?: string}.',
      ].join(" ")

      const contextLines = meetings.slice(0, 12).map((m) => {
        const stage = meetingStage(m)
        const decisions = m.decisions
          .slice(0, 6)
          .map((d) => `${d.title} [${d.status}]`)
          .join("; ")
        const actions = m.actionItems
          .slice(0, 6)
          .map((a) => `${a.task} [${a.status}]`)
          .join("; ")
        const snippets =
          m.id === matched?.id || meetings.indexOf(m) < 3
            ? [...m.segments]
                .reverse()
                .slice(-8)
                .map((s) => s.text.slice(0, 160))
                .join(" | ")
            : ""
        return [
          `ID=${m.id}`,
          `Title="${m.title}"`,
          `Stage=${stage}`,
          `Speakers=${m.participants.map((p) => p.displayName).join(", ") || "none"}`,
          `PreferredTemplate=${m.template ?? "none"}`,
          `LockedTemplate=${m.document?.lockedAt ? (m.document.template ?? "yes") : "no"}`,
          m.state?.summary ? `Summary="${m.state.summary.slice(0, 400)}"` : "",
          m.document?.body
            ? `Document="${m.document.body.slice(0, 400)}"`
            : "",
          decisions ? `Decisions="${decisions}"` : "",
          actions ? `Actions="${actions}"` : "",
          snippets ? `TranscriptSnippets="${snippets}"` : "",
        ]
          .filter(Boolean)
          .join(" ; ")
      })

      const userContext = `User question: ${message}\n\nMeetings:\n${contextLines.join("\n")}`
      const bytes =
        Buffer.byteLength(systemPrompt) + Buffer.byteLength(userContext)

      await reserve(userId, matched?.id ?? "copilot", "copilot", bytes)

      try {
        const rawLlm = await getLlmProvider().completeJson(
          systemPrompt,
          userContext,
          20000
        )
        const parsedLlm = llmResponseSchema.safeParse(rawLlm)
        if (parsedLlm.success) {
          const validatedMeeting =
            (parsedLlm.data.matchedMeetingId
              ? meetings.find((m) => m.id === parsedLlm.data.matchedMeetingId)
              : undefined) ??
            matched ??
            meetings[0]

          const nav = deriveNavigation(validatedMeeting, message)
          return NextResponse.json({
            reply: parsedLlm.data.reply,
            ...(validatedMeeting
              ? { matchedMeetingId: validatedMeeting.id }
              : {}),
            ...nav,
          })
        }
        logEvent("ai", "copilot_invalid_llm_json", {
          meetingId: matched?.id,
        })
      } catch (llmError) {
        if (llmError instanceof HttpError && llmError.status === 429) {
          throw llmError
        }
        logEvent("ai", "copilot_llm_fallback", {
          meetingId: matched?.id,
          reason:
            llmError instanceof Error && llmError.name === "AbortError"
              ? "timeout"
              : "error",
        })
      }
    }

    return NextResponse.json(
      deterministicRespond(meetings, message, meetingId)
    )
  } catch (error) {
    return jsonError(error)
  }
}
