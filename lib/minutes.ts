import type { MeetingDocument } from "@prisma/client"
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

export type DetailMeeting = Meeting & {
  document: Omit<MeetingDocument, "deck"> | null
  participants: Participant[]
  segments: TranscriptSegment[]
  decisions: Decision[]
  actionItems: ActionItem[]
  state: MeetingState | null
  evidenceLinks: EvidenceLink[]
  revisions: AIRevision[]
}

export function toMarkdown(meeting: DetailMeeting) {
  const lines = [
    `# ${meeting.title}`,
    "",
    "Participants: " +
      meeting.participants
        .filter((p) => meeting.segments.some((s) => s.participantId === p.id))
        .map((p) => p.displayName)
        .join(", "),
    "## Summary",
    meeting.state?.summary || "_No summary saved._",
    "",
    "## Decisions",
    meeting.decisions.length
      ? meeting.decisions
          .map((item) => `- ${item.title}: ${item.description}`)
          .join("\n")
      : "_None_",
    "",
    "## Action items",
    meeting.actionItems.length
      ? meeting.actionItems
          .map((item) =>
            [
              "- " + item.task + " (" + item.status + ")",
              meeting.participants.find((p) => p.id === item.ownerParticipantId)
                ?.displayName,
              item.dueAt && new Date(item.dueAt).toISOString().slice(0, 10),
            ]
              .filter(Boolean)
              .join(" · ")
          )
          .join("\n")
      : "_None_",
  ]
  return lines.join("\n")
}
