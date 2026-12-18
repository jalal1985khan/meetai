import { prisma } from "@/lib/db"
import { HttpError } from "@/lib/api"

function limit(key: string, fallback: number) {
  const value = Number(process.env[key] ?? fallback)
  return Number.isSafeInteger(value) && value >= 0 ? value : 0
}

// Charge every attempted provider request, including ambiguous network failures.
export async function reserve(
  userId: string,
  meetingId: string,
  kind: "audio" | "final" | "live" | "copilot",
  bytes: number
) {
  const now = Date.now()
  const day = new Date(now).toISOString().slice(0, 10)
  const limits: [string, number, number][] = []
  if (kind === "audio") {
    limits.push(
      ["audio:" + day, 1, limit("AI_AUDIO_CLIPS_DAY", 600)],
      ["audio:" + userId + ":" + day, 1, limit("AI_USER_CLIPS_DAY", 360)],
      ["audio:" + userId + ":" + Math.floor(now / 60000), 1, 16],
      ["bytes:" + day, bytes, limit("AI_AUDIO_BYTES_DAY", 150000000)]
    )
  } else if (kind === "copilot") {
    const units = bytes + 3072 + 256
    limits.push(
      ["copilot:" + userId + ":" + day, 1, limit("AI_COPILOT_DAY", 60)],
      ["text:" + day, units, limit("AI_TEXT_UNITS_DAY", 400000)],
      ["text:" + userId + ":" + day, units, limit("AI_USER_UNITS_DAY", 200000)]
    )
  } else {
    // UTF-8 byte count conservatively bounds byte-level input tokens.
    const units = bytes + 3072 + 256
    limits.push(
      ["text:" + day, units, limit("AI_TEXT_UNITS_DAY", 400000)],
      ["text:" + userId + ":" + day, units, limit("AI_USER_UNITS_DAY", 200000)],
      [kind + ":" + meetingId + ":" + day, 1, kind === "final" ? 3 : 8],
      [kind + ":" + meetingId + ":" + Math.floor(now / 30000), 1, 1]
    )
  }
  await prisma.$transaction(async (tx) => {
    for (const [key, amount, max] of limits) {
      const counter = await tx.aiBudget.upsert({
        where: { key },
        create: { key, used: amount },
        update: { used: { increment: amount } },
      })
      if (counter.used > max)
        throw new HttpError(
          429,
          "AI usage limit reached. Recent requests are limited for 30–60 seconds. Daily allowances reset at midnight UTC."
        )
    }
  })
}

export async function accountUsage(userId: string) {
  const day = new Date().toISOString().slice(0, 10)
  const keys = ["audio:" + userId + ":" + day, "text:" + userId + ":" + day]
  const counters = await prisma.aiBudget.findMany({
    where: { key: { in: keys } },
  })
  return keys.map((key, i) => ({
    label: i === 0 ? "Audio clips" : "Summary units",
    used: counters.find((c) => c.key === key)?.used ?? 0,
    max:
      i === 0
        ? limit("AI_USER_CLIPS_DAY", 360)
        : limit("AI_USER_UNITS_DAY", 200000),
  }))
}
