"use client"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Confirm } from "@/components/workspace/shared"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import type { MeetingDocument } from "@prisma/client"
const BASE_TEMPLATES = ["Editorial", "Boardroom"]
const CATALOG_TEMPLATES = new Set([
  "Executive Summary Deck",
  "Technical Scope Proposal",
  "ROI & Business Case",
  "Quick Renewal",
  "Agency Retainer",
])

export type ReviewData = Omit<MeetingDocument, "deck">
export function Review({
  id,
  initial,
  docsConnected,
  doc,
  preferredTemplate,
}: {
  id: string
  initial: string
  docsConnected: boolean
  doc: ReviewData | null
  preferredTemplate?: string | null
}) {
  const router = useRouter()
  const [preview, setPreview] = useState(false)
  const [draft, setDraft] = useState<string | null>(null)
  const body = draft ?? doc?.body ?? initial
  const validPreferred =
    preferredTemplate &&
    (BASE_TEMPLATES.includes(preferredTemplate) ||
      CATALOG_TEMPLATES.has(preferredTemplate))
      ? preferredTemplate
      : null
  const [template, setTemplate] = useState(validPreferred ?? "Editorial")
  const templateChoices =
    validPreferred && !BASE_TEMPLATES.includes(validPreferred)
      ? [...BASE_TEMPLATES, validPreferred]
      : BASE_TEMPLATES
  const [pending, setPending] = useState("")
  const [message, setMessage] = useState("")
  const url = "/api/meetings/" + id + "/document"
  const [recipient, setRecipient] = useState("")
  const [confirmation, ask] = useState("")
  async function sync(action: "export" | "import") {
    setPending(action)
    setMessage("")
    try {
      const response = await fetch("/api/meetings/" + id + "/google-docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: doc?.version ?? 0,
          action,
          body: action === "export" ? body : undefined,
        }),
      })
      const result = await response.json()
      if (!response.ok) throw Error(result.error)
      setDraft(null)
      router.refresh()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Sync failed.")
      router.refresh()
    } finally {
      setPending("")
    }
  }
  async function emailDeck() {
    if (!doc?.lockedAt) return
    setPending("email")
    setMessage("")
    try {
      const response = await fetch("/api/meetings/" + id + "/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipient, version: doc.version }),
      })
      const result = await response.json()
      setMessage(
        response.ok
          ? "Mail service accepted the presentation for delivery."
          : result.error
      )
    } catch {
      setMessage("Could not confirm delivery. Check before resending.")
    } finally {
      setPending("")
    }
  }
  async function shareDeck() {
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error()
      const file = new File([await response.blob()], "minutes.pptx", {
        type: response.headers.get("content-type") || "",
      })
      if (!navigator.canShare?.({ files: [file] })) throw new Error()
      await navigator.share({ title: "Meeting minutes", files: [file] })
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return
      setMessage(
        "File sharing is unavailable here. Download the PPTX and attach it in your email app."
      )
    }
  }
  async function submit(action: string) {
    setPending(action)
    setMessage("")
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          body,
          template,
          version: doc?.version ?? 0,
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      setMessage(action === "save" ? "Draft saved." : "")
      router.refresh()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not save changes.")
    } finally {
      setPending("")
    }
  }
  return (
    <section
      id="review"
      className="space-y-4 rounded-2xl bg-[#FAF8F5] p-6 text-[#241914]"
    >
      <div className="text-xs font-semibold tracking-widest text-[#C94528]">
        {doc?.lockedAt
          ? "06   /   PPT SAVED"
          : doc?.approvedAt
            ? "04   /   SELECT TEMPLATE"
            : "03   /   DOCUMENT REVIEW"}
      </div>
      <h2 className="font-serif text-3xl">Meeting minutes</h2>
      <p className="text-sm">
        {doc?.approvedAt
          ? "Approved document · Version " + doc.version
          : "Check names and commitments against the transcript. Use ## for slide headings. Save edits before leaving."}
      </p>
      <div className="flex flex-wrap gap-2">
        {doc?.googleDocId && (
          <Button
            nativeButton={false}
            render={
              <a
                href={
                  "https://docs.google.com/document/d/" +
                  encodeURIComponent(doc.googleDocId) +
                  "/edit"
                }
                target="_blank"
                rel="noopener noreferrer"
              />
            }
            variant="outline"
          >
            Open Google Doc
          </Button>
        )}
        {!doc?.approvedAt &&
          (docsConnected ? (
            <>
              <Button
                disabled={!!pending || !body.trim()}
                onClick={() =>
                  doc?.googleDocId ? ask("export") : void sync("export")
                }
              >
                {doc?.googleDocId ? "Update Google Doc" : "Create Google Doc"}
              </Button>
              {doc?.googleDocId && (
                <Button
                  disabled={!!pending}
                  variant="outline"
                  onClick={() => ask("import")}
                >
                  Import Google edits
                </Button>
              )}
            </>
          ) : (
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href="/dashboard?view=integrations" />}
            >
              Connect Google Docs
            </Button>
          ))}
      </div>
      {doc?.googleDocId && !doc.approvedAt && (
        <p className="text-sm">
          Import reviewed Google text before approving. Approval uses the
          minutes shown here.
        </p>
      )}
      <a
        className="block text-sm underline"
        download="minutes.md"
        href={"data:text/markdown;charset=utf-8," + encodeURIComponent(body)}
      >
        Download minutes
      </a>
      {!doc?.approvedAt && (
        <Button
          variant="ghost"
          type="button"
          className="rounded-full border border-[#BCAFA6] px-4 py-1.5 text-sm"
          onClick={() => setPreview(!preview)}
        >
          {preview ? "Edit minutes" : "Preview minutes"}
        </Button>
      )}
      {preview || doc?.approvedAt ? (
        <article className="max-h-[32rem] space-y-2 overflow-auto rounded-xl border border-[#E6E0D8] bg-white p-6 leading-relaxed [overflow-wrap:anywhere]">
          {body.split("\n").map((line, index) =>
            line.startsWith("# ") ? (
              <h3 key={index} className="font-serif text-2xl">
                {line.slice(2)}
              </h3>
            ) : line.startsWith("## ") ? (
              <h4 key={index} className="pt-3 font-semibold text-[#C94528]">
                {line.slice(3)}
              </h4>
            ) : (
              <p key={index}>
                {line.replace(/^- /, "• ").replace(/^_(.*)_$/, "$1")}
              </p>
            )
          )}
        </article>
      ) : (
        <Textarea
          aria-label="Meeting minutes"
          className="min-h-72 w-full rounded-xl border border-[#E6E0D8] bg-white p-6 leading-7"
          readOnly={!!doc?.approvedAt || !!pending}
          value={body}
          onChange={(e) => setDraft(e.target.value)}
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        {!doc?.approvedAt ? (
          <>
            <Button disabled={!!pending} onClick={() => submit("save")}>
              Save draft
            </Button>
            <Button
              className="bg-[#C94528] text-white hover:bg-[#932f18]"
              disabled={!!pending}
              onClick={() => submit("approve")}
            >
              Approve minutes
            </Button>
            {doc && (
              <Button variant="ghost" onClick={() => setDraft(initial)}>
                Load latest outcomes into editor
              </Button>
            )}
          </>
        ) : (
          <>
            {doc.lockedAt ? (
              <>
                <span>{doc.template} · Locked</span>
                <a
                  className="rounded-full bg-[#C94528] px-5 py-2 text-white"
                  href={url}
                >
                  Download PPTX
                </a>
                <Button onClick={shareDeck}>Share via device</Button>
                <form
                  method="post"
                  className="flex w-full flex-wrap gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    ask("email")
                  }}
                >
                  <Input
                    className="rounded-lg border bg-white px-3 py-2 text-sm"
                    aria-label="Recipient email"
                    placeholder="Recipient email"
                    type="email"
                    required
                    maxLength={254}
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                  />
                  <Button
                    type="submit"
                    disabled={!!pending || !recipient.trim()}
                  >
                    Email PPTX
                  </Button>
                </form>
              </>
            ) : (
              <>
                {templateChoices.map((t) => (
                  <Button
                    variant="ghost"
                    key={t}
                    aria-pressed={template === t}
                    className={
                      "rounded-lg border p-5 font-serif aria-pressed:ring-2 aria-pressed:ring-[#C94528] " +
                      (t === "Boardroom"
                        ? "bg-[#241914] text-[#F5B749]"
                        : "bg-white")
                    }
                    onClick={() => setTemplate(t)}
                    disabled={!!pending}
                  >
                    {t}
                  </Button>
                ))}
                <Button disabled={!!pending} onClick={() => submit("lock")}>
                  Approve & lock · Build in Canvas
                </Button>
              </>
            )}
            <Button
              variant="ghost"
              disabled={!!pending}
              onClick={() => {
                if (doc.lockedAt) ask("reopen")
                else void submit("reopen")
              }}
            >
              Reopen for editing
            </Button>
          </>
        )}
      </div>
      <p role="status">
        {pending === "lock"
          ? "Canvas is building your slides…"
          : pending
            ? "Saving…"
            : message}
      </p>
      {confirmation === "import" || confirmation === "export" ? (
        <Confirm
          title={
            confirmation === "import"
              ? "Import Google edits?"
              : "Update Google Doc?"
          }
          description={
            confirmation === "import"
              ? "Replace the local draft, including unsaved changes, with the Google Doc’s text."
              : "Replace the Google Doc text with this draft. Custom formatting may be lost."
          }
          close={() => ask("")}
          accept={() => sync(confirmation)}
        />
      ) : (
        confirmation && (
          <Confirm
            title={
              confirmation === "email"
                ? "Send presentation?"
                : "Reopen minutes?"
            }
            description={
              confirmation === "email"
                ? "Send the approved PowerPoint to " + recipient + "?"
                : "This removes the current presentation."
            }
            close={() => ask("")}
            accept={
              confirmation === "email" ? emailDeck : () => submit("reopen")
            }
          />
        )
      )}
    </section>
  )
}
