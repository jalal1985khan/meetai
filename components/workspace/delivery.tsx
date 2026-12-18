import { connectGoogleCalendar, connectGoogleDocs } from "@/app/actions/auth"
import { useSearchParams, useRouter } from "next/navigation"
import { Suspense, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from "@/components/ui/table"
import { items } from "./catalog"
import {
  Panel,
  Heading,
  Icon,
  Tag,
  Confirm,
  api,
  read,
  useLocal,
  type Props,
} from "./shared"
const categories = [
  "All",
  "Meeting Listeners",
  "Docs & Review",
  "PPT & Delivery",
  "CRM & Calendar",
]
function DocsIntegration({ data }: { data: Props["data"] }) {
  const router = useRouter()
  const [confirm, ask] = useState(false)
  const status = useSearchParams().get("docs")
  const { connected, canConnect } = data.docs
  return (
    <Panel>
      <div className="flex justify-between">
        <Icon name="article" />
        <Tag>{connected ? "Connected" : "Not connected"}</Tag>
      </div>
      <Heading title="Google Docs" desc="Docs & Review" />
      <p className="flex-1 text-muted-foreground">
        Create private review documents and import edits. Only files opened or
        created with this app are accessible.
      </p>
      {status === "account" && (
        <p role="alert">Use the same Google account you signed in with.</p>
      )}
      {status === "denied" && (
        <p role="alert">Grant file access to connect Google Docs.</p>
      )}
      {connected ? (
        <>
          <Button
            variant="outline"
            nativeButton={false}
            render={<a href="/settings" />}
          >
            Configure automatic export
          </Button>
          <Button variant="ghost" onClick={() => ask(true)}>
            Disconnect
          </Button>
        </>
      ) : canConnect ? (
        <form action={connectGoogleDocs}>
          <Button className="w-full" type="submit">
            Connect Google Docs
          </Button>
        </form>
      ) : (
        <p>Sign in with Google to connect.</p>
      )}
      {confirm && (
        <Confirm
          title="Disconnect Google Docs?"
          description="Stops exports and clears saved Google tokens. Existing files stay in Drive. Revoke app access in your Google account to remove the grant."
          close={() => ask(false)}
          accept={async () => {
            const r = await fetch("/api/account/google-docs", {
              method: "DELETE",
            })
            if (!r.ok) throw Error("Disconnect failed.")
            toast.success("Google Docs disconnected.")
            router.refresh()
          }}
        />
      )}
    </Panel>
  )
}
function CalendarIntegration({ data }: { data: Props["data"] }) {
  const router = useRouter()
  const [confirm, ask] = useState(false)
  const [loading, setLoading] = useState(false)
  const [events, setEvents] = useState<
    Array<{ id: string; title: string; startAt: string | null; meetUrl: string | null }> | null
  >(null)
  const status = useSearchParams().get("calendar")
  const { connected, canConnect } = data.calendar

  async function loadUpcoming() {
    setLoading(true)
    try {
      const r = await fetch("/api/account/google-calendar")
      const payload = await r.json().catch(() => null)
      if (!r.ok) {
        toast.error(payload?.error || "Unable to load upcoming events.")
        return
      }
      setEvents(payload?.events ?? [])
    } catch {
      toast.error("Unable to reach Google Calendar.")
    } finally {
      setLoading(false)
    }
  }

  async function startEventMeeting(meetUrl: string) {
    try {
      const { meeting } = await api("", {
        meetUrl,
        sourceMode: "browser_capture",
        language: "auto",
      })
      location.assign("/meetings/" + meeting.id)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not start meeting.")
    }
  }

  return (
    <Panel>
      <div className="flex items-center justify-between">
        <span className="rounded-lg bg-background p-2 text-primary">
          <Icon name="calendar_month" />
        </span>
        <Tag
          className={
            connected
              ? "bg-[#e6f4ea] text-[#165b31]"
              : "bg-muted text-muted-foreground"
          }
        >
          {connected ? "Connected" : "Not connected"}
        </Tag>
      </div>
      <Heading title="Google Calendar" desc="CRM & Calendar" />
      <p className="flex-1 text-muted-foreground">
        Detect upcoming multi-person calls and queue the transcriber
        automatically.
      </p>
      {status === "account" && (
        <p role="alert" className="text-xs text-destructive">
          Use the same Google account you signed in with.
        </p>
      )}
      {status === "denied" && (
        <p role="alert" className="text-xs text-destructive">
          Grant calendar read access to connect Google Calendar.
        </p>
      )}
      {events && (
        <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-xs">
          {events.length === 0 ? (
            <p className="text-muted-foreground">No upcoming events found.</p>
          ) : (
            events.slice(0, 4).map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{ev.title}</p>
                  {ev.startAt && (
                    <p className="text-muted-foreground">
                      {new Date(ev.startAt).toLocaleString()}
                    </p>
                  )}
                </div>
                {ev.meetUrl && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void startEventMeeting(ev.meetUrl!)}
                  >
                    Listen
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      )}
      {connected ? (
        <div className="flex flex-col gap-2">
          <Button
            variant="outline"
            disabled={loading}
            onClick={() => void loadUpcoming()}
          >
            {loading ? "Loading…" : "View upcoming calls"}
          </Button>
          <Button variant="ghost" onClick={() => ask(true)}>
            Disconnect
          </Button>
        </div>
      ) : canConnect ? (
        <form action={connectGoogleCalendar}>
          <Button className="w-full" type="submit">
            Connect Google Calendar
          </Button>
        </form>
      ) : (
        <p className="text-xs text-muted-foreground">
          Sign in with Google to connect.
        </p>
      )}
      {confirm && (
        <Confirm
          title="Disconnect Google Calendar?"
          description="Stops upcoming call detection. Existing meetings in your workspace are kept."
          close={() => ask(false)}
          accept={async () => {
            const r = await fetch("/api/account/google-calendar", {
              method: "DELETE",
            })
            if (!r.ok) throw Error("Disconnect failed.")
            setEvents(null)
            router.refresh()
          }}
        />
      )}
    </Panel>
  )
}

function HubSpotIntegration({ data }: { data: Props["data"] }) {
  const router = useRouter()
  const [confirm, ask] = useState(false)
  const status = useSearchParams().get("hubspot")
  const { connected, configured } = data.hubspot
  return (
    <Panel>
      <div className="flex items-center justify-between">
        <span className="rounded-lg bg-background p-2 text-primary">
          <Icon name="hub" />
        </span>
        <Tag
          className={
            connected
              ? "bg-[#e6f4ea] text-[#165b31]"
              : "bg-muted text-muted-foreground"
          }
        >
          {connected
            ? "Connected"
            : configured
              ? "Not connected"
              : "Not configured"}
        </Tag>
      </div>
      <Heading title="HubSpot CRM" desc="CRM & Calendar" />
      <p className="flex-1 text-muted-foreground">
        Push approved MOMs, Google Doc links, and final PPT decks to deal
        records.
      </p>
      {status === "denied" && (
        <p role="alert" className="text-xs text-destructive">
          HubSpot authorization was cancelled or invalid.
        </p>
      )}
      {status === "error" && (
        <p role="alert" className="text-xs text-destructive">
          HubSpot token exchange failed. Check your app credentials.
        </p>
      )}
      {status === "unconfigured" && (
        <p role="alert" className="text-xs text-destructive">
          Set HUBSPOT_CLIENT_ID and HUBSPOT_CLIENT_SECRET on the server.
        </p>
      )}
      {connected ? (
        <Button variant="ghost" onClick={() => ask(true)}>
          Disconnect
        </Button>
      ) : configured ? (
        <Button
          nativeButton={false}
          render={<a href="/api/integrations/hubspot/connect" />}
          className="w-full"
        >
          Connect HubSpot
        </Button>
      ) : (
        <Button
          onClick={() =>
            toast.error(
              "Set HUBSPOT_CLIENT_ID and HUBSPOT_CLIENT_SECRET in .env to enable HubSpot CRM."
            )
          }
        >
          Connect HubSpot
        </Button>
      )}
      {confirm && (
        <Confirm
          title="Disconnect HubSpot CRM?"
          description="Removes saved HubSpot tokens. Notes already pushed to HubSpot remain untouched."
          close={() => ask(false)}
          accept={async () => {
            const r = await fetch("/api/account/hubspot", {
              method: "DELETE",
            })
            if (!r.ok) throw Error("Disconnect failed.")
            router.refresh()
          }}
        />
      )}
    </Panel>
  )
}

function Integration({ data, index }: { data: Props["data"]; index: number }) {
  const item = items[index]
  const available = [0, 1, 2, 4].includes(index) || (index === 5 && data.mail)
  const [enabled, set] = useLocal(data.user, "integration" + index, true)
  const active = available && enabled
  if (index === 3) {
    return (
      <Suspense
        fallback={
          <Panel>
            <div className="flex justify-between">
              <Icon name="article" />
              <Tag>{data.docs.connected ? "Connected" : "Not connected"}</Tag>
            </div>
            <Heading title="Google Docs" desc="Docs & Review" />
            <p className="flex-1 text-muted-foreground">
              Loading Google Docs integration…
            </p>
          </Panel>
        }
      >
        <DocsIntegration data={data} />
      </Suspense>
    )
  }
  if (index === 6) {
    return (
      <Suspense
        fallback={
          <Panel>
            <Heading title="HubSpot CRM" desc="CRM & Calendar" />
            <p className="flex-1 text-muted-foreground">
              Loading HubSpot CRM integration…
            </p>
          </Panel>
        }
      >
        <HubSpotIntegration data={data} />
      </Suspense>
    )
  }
  if (index === 7) {
    return (
      <Suspense
        fallback={
          <Panel>
            <Heading title="Google Calendar" desc="CRM & Calendar" />
            <p className="flex-1 text-muted-foreground">
              Loading Google Calendar integration…
            </p>
          </Panel>
        }
      >
        <CalendarIntegration data={data} />
      </Suspense>
    )
  }
  return (
    <Panel>
      <div className="flex items-center justify-between">
        <span className="rounded-lg bg-background p-2 text-primary">
          <Icon name={item.icon} />
        </span>
        <Tag
          className={
            active
              ? "bg-[#e6f4ea] text-[#165b31]"
              : "bg-muted text-muted-foreground"
          }
        >
          {active
            ? index < 3
              ? "Browser capture"
              : index === 4
                ? "Built in"
                : "Connected"
            : index === 5 && !data.mail
              ? "Not configured"
              : available
                ? "Available"
                : "Not connected"}
        </Tag>
      </div>
      <Heading title={item.name} desc={item.category} />
      <p className="flex-1 text-muted-foreground">{item.desc}</p>
      <Button
        variant={active ? "outline" : "default"}
        onClick={() => {
          if (index === 5 && !data.mail) {
            return toast.error(
              "Set RESEND_API_KEY and MEETING_EMAIL_FROM on the server to enable email delivery."
            )
          }
          if (!available) return toast("Provider authorization is required.")
          const next = !enabled
          set(next)
          toast(item.name + (enabled ? " disconnected" : " connected"))
        }}
      >
        {active ? "Disable" : "Connect"}
      </Button>
    </Panel>
  )
}
export function Integrations({ data, q }: Props) {
  const [cat, set] = useState("All")
  return (
    <Tabs value={cat} onValueChange={set} className="gap-6">
      <TabsList className="h-auto! max-w-full flex-wrap">
        {categories.map((c) => (
          <TabsTrigger key={c} value={c}>
            {c === "All" ? "All (8)" : c}
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {items.map(
          (item, index) =>
            (cat === "All" || item.category === cat) &&
            (item.name + " " + item.category).toLowerCase().includes(q) && (
              <Integration key={item.name} data={data} index={index} />
            )
        )}
      </div>
    </Tabs>
  )
}
const defaults = [
  "Subject: First Things — Meeting MOM & Final PPT Deck",
  "Subject: Quick walkthrough of your rollout slides",
  "Subject: Any feedback on the Executive Summary deck before Friday?",
]
const details = [
  "Attaches the exported .pptx file and approved MOM summary.",
  "Highlights key decision slides and links back to the approved summary for stakeholder comments.",
  "Follow up on the target launch date discussed during the meeting.",
]
const empty: string[] = [],
  initialLog: string[][] = []
function Draft({
  user,
  name,
  index,
  query,
}: {
  user: string
  name: string
  index: number
  query: string
}) {
  const [subject, set] = useLocal(
    user,
    index < 3 ? "subject" + index : "seq:" + name,
    name
  )
  const [edit, change] = useState<string>()
  if (!subject.toLowerCase().includes(query)) return null
  return (
    <Panel className="flex-row flex-wrap items-center justify-between p-4 sm:p-4">
      <div className="flex-1 basis-56">
        <p className="text-xs font-medium text-primary">
          {"Step " +
            (index + 1) +
            " · " +
            ([
              "Day 0 (On Canvas PPT Ready)",
              "Day 3 (If PPT not downloaded)",
              "Day 7 (Stakeholder check-in)",
            ][index] || "Draft")}
        </p>
        <p className="font-semibold">{subject}</p>
        <p className="text-muted-foreground">
          {details[index] || "Custom follow-up step"}
        </p>
      </div>
      <Button variant="outline" onClick={() => change(subject)}>
        Edit Step
      </Button>
      {edit !== undefined && (
        <Confirm
          title="Edit Step"
          description="Update the draft subject on this device."
          close={() => change(undefined)}
          accept={async () => {
            if (!edit.trim()) throw Error("Enter a subject.")
            set(edit.trim())
          }}
        >
          <Input
            aria-label="Subject"
            value={edit}
            onChange={(e) => change(e.target.value)}
          />
        </Confirm>
      )}
    </Panel>
  )
}
export function Email({ data, q }: Props) {
  const decks = data.rows.filter((r) => r.stage === "PPT Saved")
  const [id, set] = useState(
    decks.find((r) => r.id === data.selected)?.id || decks[0]?.id || ""
  )
  const [address, update] = useState(""),
    [confirm, ask] = useState(false),
    [draft, change] = useState<string>()
  const [log, record] = useLocal(data.user, "sent", initialLog),
    [extra, add] = useLocal(data.user, "sequences", empty)
  const recipients = [
    ...new Set(
      address
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    ),
  ]
  function check() {
    if (!data.mail) {
      return toast.error(
        "Set RESEND_API_KEY and MEETING_EMAIL_FROM on the server to enable email delivery."
      )
    }
    if (!read(data.user, "integration5", true)) {
      return toast.error(
        "Enable Gmail / Email Delivery in Integrations before sending."
      )
    }
    if (
      !recipients.length ||
      recipients.length > 10 ||
      recipients.some((v) => !/^\S+@\S+\.\S+$/.test(v))
    )
      return toast.error("Enter up to 10 comma-separated emails.")
    ask(true)
  }
  async function send() {
    const { meeting } = await api("/" + id)
    if (!meeting.document?.lockedAt) throw Error("Choose a saved presentation.")
    let entries = log
    for (const recipient of recipients) {
      await api("/" + id + "/email", {
        recipient,
        version: meeting.document.version,
      })
      entries = [
        [meeting.title, recipient, new Date().toLocaleString(), "Accepted"],
        ...entries,
      ]
      record(entries)
    }
    update("")
    toast.success("Accepted for delivery.")
  }
  return (
    <>
      <div className="flex justify-end">
        <Button className="rounded-full" onClick={() => change("")}>
          + New Sequence
        </Button>
      </div>
      <Tabs defaultValue="draft" className="gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="draft">
              PPT Delivery &amp; Sequences
            </TabsTrigger>
            <TabsTrigger value="sent">
              {"Sent Log (" + log.length + ")"}
            </TabsTrigger>
          </TabsList>
          <div className="flex flex-wrap gap-2">
            <Tag>— Avg. Open Rate</Tag>
            <Tag>— Reply Rate</Tag>
            <Tag>{log.length + " PPTs Emailed"}</Tag>
          </div>
        </div>
        <TabsContent value="draft" className="space-y-6">
          <Panel>
            <Heading
              title="Quick Email PPT Dispatch"
              desc="Send a saved presentation to meeting attendees."
            >
              <Tag>Stage 6 · Email Delivery</Tag>
            </Heading>
            {!data.mail && (
              <p
                role="status"
                className="rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900"
              >
                Email delivery is not configured on this server. Set{" "}
                <code>RESEND_API_KEY</code> and{" "}
                <code>MEETING_EMAIL_FROM</code> on the server to enable sending
                presentations via email.
              </p>
            )}
            <div className="grid items-end gap-3 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="ppt-select">Saved Canvas PPT Deck</Label>
                <NativeSelect
                  id="ppt-select"
                  className="w-full"
                  value={id}
                  onChange={(e) => set(e.target.value)}
                >
                  {!decks.length && (
                    <NativeSelectOption value="">
                      No saved PPTs
                    </NativeSelectOption>
                  )}
                  {decks.map((d) => (
                    <NativeSelectOption key={d.id} value={d.id}>
                      {d.title + ".pptx"}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-2">
                <Label htmlFor="recipients-input">Meeting Recipients</Label>
                <Input
                  id="recipients-input"
                  value={address}
                  onChange={(e) => update(e.target.value)}
                  placeholder="Recipient email"
                />
              </div>
              <Button disabled={!id} onClick={check}>
                <Icon name="send" />
                Send PPT via Email
              </Button>
            </div>
          </Panel>
          <Panel>
            <Heading
              title="Post-Canvas PPT Delivery Sequence (Default)"
              desc="Review each step before sending."
            >
              <Tag>Draft</Tag>
            </Heading>
            {[...defaults, ...extra].map((name, index) => (
              <Draft
                key={index}
                index={index}
                name={name}
                user={data.user}
                query={q}
              />
            ))}
          </Panel>
        </TabsContent>
        <TabsContent value="sent">
          <Panel>
            <Heading title="Recent PPT Email Deliveries" />
            <Table>
              <TableHeader>
                <TableRow>
                  {["Meeting", "Recipient", "Date", "Status"].map((s) => (
                    <TableHead key={s}>{s}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {log.map((row, i) => (
                  <TableRow key={i}>
                    {row.map((value, j) => (
                      <TableCell key={j}>{value}</TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>
        </TabsContent>
      </Tabs>
      {draft !== undefined && (
        <Confirm
          title="New Sequence"
          description="Create a draft on this device."
          close={() => change(undefined)}
          accept={async () => {
            if (!draft.trim()) throw Error("Enter a subject.")
            add([...extra, draft.trim()])
          }}
        >
          <Input
            aria-label="Subject"
            value={draft}
            onChange={(e) => change(e.target.value)}
          />
        </Confirm>
      )}
      {confirm && (
        <Confirm
          title="Send presentation?"
          description={
            "Send " +
            decks.find((d) => d.id === id)?.title +
            " to " +
            recipients.join(", ") +
            "?"
          }
          close={() => ask(false)}
          accept={send}
        />
      )}
    </>
  )
}
