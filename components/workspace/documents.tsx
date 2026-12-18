import { useState, useEffect, useRef } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { templates } from "./catalog"
import {
  Action,
  Panel,
  Heading,
  Tag,
  Confirm,
  read,
  useLocal,
  api,
  type Props,
  type Meeting,
} from "./shared"

export function Calls({ data, q }: Props) {
  const rows = data.rows.filter((r) =>
    (r.title + " " + r.speakers + " " + r.client + " " + r.stage)
      .toLowerCase()
      .includes(q)
  )
  const [selected, set] = useState(data.selected)
  const row = rows.find((r) => r.id === selected) || rows[0]
  const id = row?.id
  const [meeting, load] = useState<Meeting>()
  useEffect(() => {
    let active = true
    if (id)
      api("/" + id)
        .then((res) => {
          if (active) load(res.meeting)
        })
        .catch((e) => toast.error(e.message))
    return () => {
      active = false
    }
  }, [id])
  const m = meeting?.id === id ? meeting : undefined
  const mom = m
    ? m.document?.body ||
      [
        m.state?.summary || "No summary yet.",
        ...m.decisions.map((d) => "Decision: " + d.title),
        ...m.actionItems.map((a) => "Action item: " + a.task),
      ].join("\n")
    : ""
  if (!row) return <Panel>No matching calls.</Panel>
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
      <Panel className="gap-0 divide-y p-0 sm:p-0">
        {rows.map((r) => (
          <Button
            variant="ghost"
            key={r.id}
            onClick={() => set(r.id)}
            aria-pressed={r.id === id}
            className="h-auto justify-between rounded-none p-4 whitespace-normal aria-pressed:bg-accent/60"
          >
            <span className="min-w-0 text-left font-semibold">
              {r.title}
              <span className="mt-1 block text-xs font-normal text-muted-foreground">
                {r.meta}
              </span>
            </span>
            <Tag className={r.badge}>{r.stage}</Tag>
          </Button>
        ))}
      </Panel>
      <Panel className="min-w-0">
        <Tabs defaultValue="mom" className="gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-primary">{row.meta}</p>
              <h2 className="text-lg font-semibold">{row.title}</h2>
            </div>
            <TabsList>
              <TabsTrigger value="mom">MOM &amp; Outcome</TabsTrigger>
              <TabsTrigger id="tab-raw" value="raw">
                Raw Transcript
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="mom">
            <div
              id="panel-mom"
              className="max-h-[55vh] space-y-3 overflow-auto"
            >
              <h3 className="font-semibold">Minutes of Meeting (MOM)</h3>
              <p className="whitespace-pre-wrap">{mom || "Loading minutes…"}</p>
            </div>
          </TabsContent>
          <TabsContent value="raw">
            <div
              id="panel-raw"
              className="max-h-[55vh] space-y-3 overflow-auto"
            >
              {m?.segments.map((s) => (
                <p key={s.id}>
                  <strong className="text-xs text-primary">
                    {new Date(s.startAt).toLocaleTimeString()} ·{" "}
                    {m.participants.find((p) => p.id === s.participantId)
                      ?.displayName || "Speaker"}
                    :{" "}
                  </strong>
                  {s.rawText || s.text}
                </p>
              ))}
              {m && !m.segments.length && "No transcript yet."}
            </div>
          </TabsContent>
        </Tabs>
        <Separator />
        <div className="flex flex-wrap gap-2">
          <Action primary label="Create & Review Google Doc" id={id} />
          <Button
            variant="outline"
            disabled={!mom}
            onClick={() =>
              navigator.clipboard.writeText(mom).then(
                () => toast.success("Minutes copied"),
                () => toast.error("Clipboard unavailable")
              )
            }
          >
            Copy MOM Summary
          </Button>
        </div>
      </Panel>
    </div>
  )
}
export function Decks({ data, q }: Props) {
  return (
    <>
      <Panel>
        <Heading
          title={data.fields.title + " — Manual Review Doc (Google Doc)"}
          desc="Ready for human approval before template lock"
        >
          {data.review && (
            <Action primary label="Approve & Lock Template" id={data.review} />
          )}
        </Heading>
        <p className="rounded-lg border bg-background p-4 whitespace-pre-wrap">
          {data.fields.excerpt}
        </p>
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        {data.rows
          .filter((r) => (r.title + " " + r.client).toLowerCase().includes(q))
          .map((r) => (
            <Panel key={r.id}>
              <div className="flex justify-between">
                <span className="text-xs font-semibold text-primary">
                  {r.client}
                </span>
                <Tag className={r.badge}>{r.stage}</Tag>
              </div>
              <Heading title={r.title} desc={r.meta} />
              <Separator />
              <div className="flex flex-wrap gap-2">
                <Action primary label={r.primary} id={r.id} />
                <Action label={r.secondary} id={r.id} />
              </div>
            </Panel>
          ))}
      </div>
    </>
  )
}
export function Templates({ data, q }: Props) {
  const [locked, set] = useLocal(data.user, "template", templates[0].name)
  const [preview, show] = useState<(typeof templates)[number]>()
  const [confirm, ask] = useState(false)
  const row = data.selected
    ? data.rows.find((r) => r.id === data.selected)
    : data.rows.find((r) => r.stage === "Template Lock")
  const selectedRow = data.selected
    ? data.rows.find((r) => r.id === data.selected)
    : undefined
  const selectedPreferred =
    selectedRow?.preferredTemplate &&
    templates.some((t) => t.name === selectedRow.preferredTemplate)
      ? selectedRow.preferredTemplate
      : undefined
  const setRef = useRef(set)
  useEffect(() => {
    setRef.current = set
  })
  const appliedRef = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!data.selected || !selectedPreferred) return
    if (appliedRef.current === data.selected + ":" + selectedPreferred) return
    appliedRef.current = data.selected + ":" + selectedPreferred
    queueMicrotask(() => {
      setRef.current(selectedPreferred)
    })
  }, [data.selected, selectedPreferred])
  async function dispatch() {
    if (!row) return
    const { meeting } = await api("/" + row.id)
    const doc = meeting.document
    if (!doc?.approvedAt || doc.lockedAt)
      throw Error("Review the meeting before locking this template.")
    await api("/" + row.id + "/document", {
      body: doc.body,
      version: doc.version,
      template: locked,
      action: "lock",
    })
    location.assign("/dashboard?view=decks")
  }
  return (
    <>
      <div className="flex justify-end">
        <Button
          id="dispatch-canvas-btn"
          className="h-10 rounded-full px-5"
          onClick={() => {
            if (!row)
              return toast("Approve minutes in Proposals & Decks first.")
            if (!read(data.user, "integration4", true))
              return toast("Enable Canvas in Integrations.")
            ask(true)
          }}
        >
          Send Locked to Canvas
        </Button>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {templates
          .filter((t) => t.name.toLowerCase().includes(q))
          .map((t) => (
            <article key={t.name}>
              <Panel
                className={
                  "h-full " + (locked === t.name ? "border-primary" : "")
                }
              >
                <div className="flex items-center justify-between">
                  <Tag
                    className={
                      locked === t.name ? "bg-[#e6f4ea] text-[#165b31]" : ""
                    }
                  >
                    {locked === t.name ? "Locked & Approved" : t.tag}
                  </Tag>
                  <span className="text-xs text-muted-foreground">
                    {t.slides}
                  </span>
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{t.name}</h2>
                  <p className="text-xs font-medium text-primary">
                    {t.audience}
                  </p>
                </div>
                <p className="flex-1 text-muted-foreground">{t.desc}</p>
                <Separator />
                <div className="flex flex-wrap gap-2">
                  <Button
                    className="lock-btn rounded-full aria-pressed:bg-sidebar"
                    aria-pressed={locked === t.name}
                    onClick={() => set(t.name)}
                  >
                    {locked === t.name ? "Locked" : "Lock & Approve"}
                  </Button>
                  <Button
                    variant="outline"
                    className="preview-btn"
                    onClick={() => show(t)}
                  >
                    Preview
                  </Button>
                </div>
              </Panel>
            </article>
          ))}
      </div>
      <Dialog
        open={!!preview}
        onOpenChange={(open) => {
          if (!open) show(undefined)
        }}
      >
        <DialogContent className="bg-sidebar text-sidebar-foreground">
          <DialogTitle className="font-serif text-3xl text-[#f5b749]">
            {preview?.name}
          </DialogTitle>
          <DialogDescription className="text-sidebar-foreground">
            {preview?.desc}
          </DialogDescription>
        </DialogContent>
      </Dialog>
      {confirm && row && (
        <Confirm
          title="Build presentation?"
          description={
            "Lock " +
            locked +
            " for " +
            row.title +
            " and build the presentation?"
          }
          close={() => ask(false)}
          accept={dispatch}
        />
      )}
    </>
  )
}
