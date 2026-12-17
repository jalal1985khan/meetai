"use client"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
export function PrivacyForm() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Meeting history and privacy</CardTitle>
        <CardDescription>
          Transcripts, speaker labels, summaries, and note revisions stay in
          your account until you delete your account. Raw audio is not saved by
          this app.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          Audio chunks may be sent to the configured transcription provider for
          processing. Only transcript text and derived notes are retained here.
        </p>
      </CardContent>
    </Card>
  )
}
