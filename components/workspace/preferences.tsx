import { useState } from "react"
import { signIn, signOut } from "next-auth/react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Separator } from "@/components/ui/separator"
import { templates } from "./catalog"
import {
  Tag,
  Confirm,
  Panel,
  Heading,
  Icon,
  useTask,
  useLocal,
  save,
  emitWorkspaceSync,
  type Props,
} from "./shared"
import { signOutAction } from "@/app/actions/auth"
function Identity({ data }: { data: Props["data"] }) {
  return (
    <div className="flex min-w-0 items-center gap-4">
      <Avatar className="size-14">
        <AvatarFallback className="bg-[#f5b749] font-serif text-2xl text-sidebar">
          {data.fields.initials}
        </AvatarFallback>
      </Avatar>
      <div>
        <strong>{data.fields.user}</strong>
        <p className="text-muted-foreground">{data.fields.email}</p>
      </div>
    </div>
  )
}
function Option({
  title,
  desc,
  checked,
  disabled,
  onChange,
  pref,
}: {
  title: string
  desc: string
  checked: boolean
  disabled?: boolean
  onChange: (v: boolean) => void
  pref?: string
}) {
  return (
    <Label className="flex justify-between gap-4 border-t pt-4">
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="mt-1 block leading-5 font-normal text-muted-foreground">
          {desc}
        </span>
      </span>
      <Checkbox
        className="size-5"
        data-pref={pref}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </Label>
  )
}
async function changeNote(preference: "live" | "summary", enabled: boolean) {
  const result = await fetch("/api/account/notes", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preference, enabled }),
  })
  if (!result.ok) throw Error("Unable to save this preference.")
}
export function Profile({ data, q }: Props) {
  const f = data.fields
  const [prefs, set] = useState(data.prefs),
    [modal, show] = useState("")
  const { busy, run } = useTask()
  function change(preference: keyof typeof prefs, enabled: boolean) {
    run(async () => {
      await changeNote(preference, enabled)
      set({ ...prefs, [preference]: enabled })
      if (preference === "summary") emitWorkspaceSync("autoSummary", enabled)
      toast.success("Note preference saved.")
    })
  }
  async function remove() {
    const result = await fetch("/api/account", { method: "DELETE" })
    if (!result.ok) throw Error("Account deletion failed.")
    for (const key of Object.keys(localStorage))
      if (key.startsWith("first-things:" + data.user + ":"))
        localStorage.removeItem(key)
    await signOut({ redirectTo: "/" })
  }
  return (
    <>
      <form action={signOutAction} className="flex justify-end">
        <Button id="header-signout-btn" variant="outline" type="submit">
          <Icon name="logout" />
          Sign Out
        </Button>
      </form>
      {("your profile google sync " + f.user + " " + f.email)
        .toLowerCase()
        .includes(q) && (
        <section>
          <Panel>
            <Heading title="Your profile" desc={f.identity}>
              <Tag className="bg-[#e6f4ea] text-[#165b31]">{f.linked}</Tag>
            </Heading>
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-4">
              <Identity data={data} />
              <Button
                variant="outline"
                onClick={() => (data.google ? show("sync") : location.reload())}
              >
                <Icon name="sync" />
                {f.sync}
              </Button>
            </div>
          </Panel>
        </section>
      )}
      {"ai notes live speaker extract post-meeting mom review draft".includes(
        q
      ) && (
        <section>
          <Panel>
            <Heading title="AI notes" desc={f.notes}>
              <Tag>{prefs.live || prefs.summary ? "Active" : "Off"}</Tag>
            </Heading>
            <Option
              pref="live"
              title="Live speaker extract"
              desc="Capture multi-speaker transcripts and action items in real time during calls."
              checked={prefs.live}
              disabled={busy || !data.available.live}
              onChange={(v) => change("live", v)}
            />
            <Option
              pref="summary"
              title="Post-meeting MOM & review draft"
              desc="Automatically summarize outcomes on call finish and prepare a review doc."
              checked={prefs.summary}
              disabled={busy || !data.available.summary}
              onChange={(v) => change("summary", v)}
            />
          </Panel>
        </section>
      )}
      {"meeting history and privacy text revision retention transcripts raw audio export my data".includes(
        q
      ) && (
        <section>
          <Panel>
            <Heading
              title="Meeting history and privacy"
              desc="How First Things handles audio, transcripts, and derived documents."
            >
              <Button
                id="export-data-btn"
                nativeButton={false}
                render={<a href="/api/account/export" download />}
                variant="outline"
              >
                <Icon name="download" />
                Export My Data
              </Button>
            </Heading>
            <Separator />
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                [
                  "Text & Revision Retention",
                  "Transcripts, speaker labels, summaries, and note revisions stay in your account until you delete your account.",
                ],
                [
                  "No Raw Audio Stored",
                  "Audio chunks may be sent to the transcription provider. Only transcript text and derived notes are retained.",
                ],
              ].map(([title, text]) => (
                <Panel key={title} className="gap-2 bg-muted p-4 sm:p-4">
                  <strong>{title}</strong>
                  <p className="text-muted-foreground">{text}</p>
                </Panel>
              ))}
            </div>
            <Button
              nativeButton={false}
              render={<a href="/history" />}
              variant="link"
              className="self-start"
            >
              History & usage
            </Button>
          </Panel>
        </section>
      )}
      {"delete account".includes(q) && (
        <section>
          <Panel className="border-primary/30 bg-[#fdece8]/40">
            <Heading
              title="Delete account"
              desc="Permanently removes your account, meetings, transcripts, review documents, and saved presentations."
            >
              <Button
                id="delete-account-btn"
                variant="destructive"
                onClick={() => show("delete")}
              >
                Delete Account
              </Button>
            </Heading>
          </Panel>
        </section>
      )}
      {modal === "delete" && (
        <Confirm
          title="Permanently delete your account?"
          description="All meetings, transcripts and saved documents will be deleted. This cannot be undone."
          close={() => show("")}
          accept={remove}
        />
      )}
      {modal === "sync" && (
        <Confirm
          title="Sync Google Profile"
          description="Sign out and reconnect with the same Google account to refresh your name and photo."
          close={() => show("")}
          accept={async () => {
            await signOut({ redirect: false })
            await signIn("google", { redirectTo: "/account" })
          }}
        />
      )}
    </>
  )
}
const formats = [
  "Executive MOM + Action Items",
  "Detailed Discovery Breakdown",
  "Technical Scope & Risks",
]
const defaults = [true, true, formats[0], true, true, true, templates[0].name]
const groups = [
  [
    "Meeting Transcriber & MOM Engine",
    "Stages 1–2",
    [
      "Multi-speaker diarization",
      "Identify and label each participant separately in raw meeting transcripts.",
    ],
    [
      "Auto-generate MOM on call finish",
      "Summarize outcomes, decisions, and action items immediately when a call ends.",
    ],
  ],
  [
    "Review Gate & Canvas PPT Pipeline",
    "Stages 3–6",
    [
      "Auto-create Google Doc for manual review",
      "Google Docs is unavailable. Review and edit the minutes in First Things.",
    ],
    [
      "Require Template Lock before Canvas dispatch",
      "Pause before Canvas PPT generation until both the review doc and template are locked & approved.",
    ],
    [
      "Save finished PPTX back to Dashboard",
      "Store the Canvas-rendered deck with a direct download link and email trigger.",
    ],
  ],
] as const
export function Settings({ data, q }: Props) {
  const [paused, pause] = useLocal(data.user, "paused", false)
  const [stored, store] = useLocal(data.user, "prefs", defaults)
  const [draft, set] = useState<typeof defaults>()
  const { busy, run } = useTask()
  const [summary, setSummary] = useState(data.prefs.summary)
  const values = draft || [
    true,
    summary,
    stored[2],
    data.docs.automatic,
    true,
    true,
    stored[6],
  ]
  function update(i: number, value: string | boolean) {
    const next = values.slice()
    next[i] = value
    set(next)
  }
  return (
    <>
      <Panel className="flex-row flex-wrap items-center justify-between">
        <Identity data={data} />
        <Button
          className="rounded-full"
          disabled={busy}
          onClick={() =>
            run(async () => {
              if (summary !== values[1]) {
                await changeNote("summary", !!values[1])
                setSummary(!!values[1])
                emitWorkspaceSync("autoSummary", !!values[1])
              }
              if (data.docs.connected) {
                const response = await fetch("/api/account/google-docs", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ automatic: !!values[3] }),
                })
                if (!response.ok)
                  throw Error("Could not update Google Docs preferences.")
              }
              store(values)
              const selectedTemplate = String(values[6]).split(" (")[0]
              save(data.user, "template", selectedTemplate)
              emitWorkspaceSync("template", selectedTemplate)
              toast.success("Changes saved.")
            })
          }
        >
          Save Changes
        </Button>
      </Panel>
      {groups.map(([title, badge, ...options], i) => {
        const idx = i ? 6 : 2
        const label = i
          ? "Default Locked Template"
          : "Default MOM Output Format"
        if (
          ![title, label, ...options.flat()].join(" ").toLowerCase().includes(q)
        )
          return null
        return (
          <Panel key={title}>
            <Heading title={title}>
              <Tag>{badge}</Tag>
            </Heading>
            {options.map(([name, desc], j) => {
              const index = (i ? 3 : 0) + j
              return (
                <Option
                  key={name}
                  title={name}
                  desc={
                    index === 3 && data.docs.connected
                      ? "Create a private Google Doc after a successful summary. Existing drafts stay unchanged."
                      : desc
                  }
                  disabled={
                    (index === 3
                      ? !data.docs.connected
                      : index !== 1 || !data.available.summary) || busy
                  }
                  checked={!!values[index]}
                  onChange={(v) => update(index, v)}
                />
              )
            })}
            <Separator />
            <Label htmlFor={"default" + i}>{label}</Label>
            <NativeSelect
              className="w-full sm:w-80"
              id={"default" + i}
              value={String(values[idx]).split(" (")[0]}
              onChange={(e) => update(idx, e.target.value)}
            >
              {i
                ? templates.map((t) => (
                    <NativeSelectOption key={t.name} value={t.name}>
                      {t.name + " (" + t.slides + ")"}
                    </NativeSelectOption>
                  ))
                : formats.map((f) => (
                    <NativeSelectOption key={f}>{f}</NativeSelectOption>
                  ))}
            </NativeSelect>
          </Panel>
        )
      })}
      <Panel>
        <Heading
          title="Pause All Meeting Listeners"
          desc="Control new live meetings on this device."
        >
          <Button variant="outline" onClick={() => pause(!paused)}>
            {paused ? "Resume Listeners" : "Pause Listeners"}
          </Button>
        </Heading>
      </Panel>
    </>
  )
}
