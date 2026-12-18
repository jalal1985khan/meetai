import { accountUsage } from "@/lib/ai/budget"
import { auth } from "@/auth"
import { redirect } from "next/navigation"

import { MeetingList } from "@/components/meetings/meeting-list"
import { StartMeetingForm } from "@/components/meetings/start-meeting-form"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { listMeetings } from "@/lib/meetings/service"

export default async function DashboardPage() {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/?auth=required")
  }

  let meetings: Awaited<ReturnType<typeof listMeetings>> = []
  let usage: Awaited<ReturnType<typeof accountUsage>> = []
  let databaseUnavailable = false
  try {
    ;[meetings, usage] = await Promise.all([
      listMeetings(session.user.id),
      accountUsage(session.user.id),
    ])
  } catch {
    databaseUnavailable = true
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 p-4 md:p-8">
      <header className="rounded-3xl bg-[#241914] p-8 text-[#FAF8F5]">
        <p className="text-xs font-semibold tracking-widest text-[#F5B749]">
          FIRST THINGS / WORKSPACE
        </p>
        <h1 className="my-5 font-serif text-4xl">
          From multi-speaker call to finished PPT
        </h1>
        <ol className="flex flex-wrap gap-3 text-sm">
          {[
            "Listen",
            "Transcribe",
            "Review minutes",
            "Lock template",
            "Canvas",
            "Download",
          ].map((step, i) => (
            <li key={step}>
              <span className="text-[#EB6344]">0{i + 1}</span> {step}
            </li>
          ))}
        </ol>
      </header>
      {databaseUnavailable ? (
        <Alert variant="destructive">
          <AlertTitle>Database unavailable</AlertTitle>
          <AlertDescription>
            Start PostgreSQL with `docker compose up -d`, then run `pnpm
            db:push`. Meeting records are not mocked.
          </AlertDescription>
        </Alert>
      ) : (
        <section className="grid gap-6 rounded-2xl border bg-card p-5 lg:grid-cols-[1fr_15rem]">
          <div className="min-w-0">
            <h2 className="mb-4 font-serif text-2xl">Connect a meeting</h2>
            <StartMeetingForm />
          </div>
          <div className="space-y-3 rounded-xl bg-muted p-4 text-xs">
            <h2 className="font-semibold">Your daily AI usage</h2>
            {usage.map((item) => (
              <div key={item.label}>
                <p className="flex flex-wrap justify-between gap-1">
                  <span>{item.label}</span>
                  <span>
                    {item.used.toLocaleString("en-US")} /{" "}
                    {item.max.toLocaleString("en-US")}
                  </span>
                </p>
                <progress
                  className="h-1 w-full accent-[#C94528]"
                  aria-label={item.label}
                  value={item.used}
                  max={item.max || 1}
                />
              </div>
            ))}
            <p className="text-muted-foreground">
              Resets at midnight UTC. Usage includes failed attempts. Workspace
              limits also apply.
            </p>
          </div>
        </section>
      )}
      {!databaseUnavailable && meetings.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No meetings yet</EmptyTitle>
            <EmptyDescription>
              Paste a meeting link to create a session. Capture will not start
              until you confirm the disclosure checkpoint.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            Live capture uses this browser&apos;s microphone in Chrome or Edge.
            Share tab audio to include remote participants.
          </EmptyContent>
        </Empty>
      ) : null}
      {meetings.length > 0 ? (
        <section className="min-w-0 rounded-2xl border bg-card p-5">
          <h2 className="mb-4 font-serif text-2xl">
            Saved meetings, review docs &amp; PPTs
          </h2>
          <MeetingList meetings={meetings} />
        </section>
      ) : null}
    </div>
  )
}
