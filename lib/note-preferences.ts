import { prisma } from "@/lib/db"
import { isLlmConfigured } from "@/lib/providers/llm"

export type Preference = "live" | "summary"
export function availableNotes() {
  const summary = isLlmConfigured()
  return { live: summary && process.env.AI_LIVE_NOTES === "true", summary }
}

// Record each switch independently so concurrent edits cannot overwrite the other switch.
export async function noteEnabled(userId: string, preference: Preference) {
  if (!availableNotes()[preference]) return false
  const latest = await prisma.auditEvent.findFirst({
    where: { userId, resourceType: "notePreference", resourceId: preference },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { action: true },
  })
  return latest?.action !== "notes.disabled"
}
export async function notePreferences(userId: string) {
  const [live, summary] = await Promise.all([
    noteEnabled(userId, "live"),
    noteEnabled(userId, "summary"),
  ])
  return { live, summary }
}
