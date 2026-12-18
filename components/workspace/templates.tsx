"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  Code2Icon,
  EyeIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { templates as builtInCatalog } from "./catalog"
import {
  Confirm,
  Panel,
  Tag,
  api,
  read,
  useLocal,
  type Props,
} from "./shared"

export type HtmlTemplate = {
  id: string
  name: string
  tag: string
  slides: string
  audience: string
  desc: string
  html: string
  isCustom?: boolean
}

function defaultSlideHtml(name: string, tag: string, audience: string, desc: string) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #241914;
      color: #faf8f5;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 40px 48px;
    }
    .tag {
      display: inline-block;
      background: #c94528;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 5px 10px;
      border-radius: 999px;
      margin-bottom: 18px;
    }
    h1 {
      font-family: Georgia, serif;
      font-size: 36px;
      line-height: 1.15;
      color: #f5b749;
      margin-bottom: 14px;
    }
    p {
      font-size: 16px;
      line-height: 1.5;
      color: #e6e0d8;
      max-width: 560px;
    }
    .footer {
      border-top: 1px solid #48382f;
      padding-top: 14px;
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: #c8bdb6;
    }
  </style>
</head>
<body>
  <div>
    <span class="tag">${tag}</span>
    <h1>${name}</h1>
    <p>${desc}</p>
  </div>
  <div class="footer">
    <span>Audience: ${audience}</span>
    <span>{{meeting_title}} · {{date}}</span>
  </div>
</body>
</html>`
}

const STARTER_HTML = defaultSlideHtml(
  "Executive Deck Slide",
  "Proposal",
  "Leadership & Stakeholders",
  "Paste your custom HTML & CSS slide design here. Use {{meeting_title}}, {{summary}}, or {{date}} placeholders."
)

const defaultTemplates: HtmlTemplate[] = builtInCatalog.map((t) => ({
  id: t.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name: t.name,
  tag: t.tag,
  slides: t.slides,
  audience: t.audience,
  desc: t.desc,
  html: defaultSlideHtml(t.name, t.tag, t.audience, t.desc),
  isCustom: false,
}))

function slugId(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") +
    "-" +
    Date.now().toString(36)
  )
}

export function Templates({ data, q }: Props) {
  const [customList, setCustomList] = useLocal<HtmlTemplate[]>(
    data.user,
    "customHtmlTemplates",
    []
  )
  const [overrides, setOverrides] = useLocal<Record<string, HtmlTemplate>>(
    data.user,
    "templateOverrides",
    {}
  )
  const [deletedIds, setDeletedIds] = useLocal<string[]>(
    data.user,
    "deletedTemplateIds",
    []
  )
  const [locked, setLocked] = useLocal(
    data.user,
    "template",
    builtInCatalog[0].name
  )

  const [preview, setPreview] = useState<HtmlTemplate | null>(null)
  const [editing, setEditing] = useState<HtmlTemplate | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<HtmlTemplate | null>(null)
  const [confirmDispatch, setConfirmDispatch] = useState(false)

  const allTemplates = useMemo(() => {
    const builtIns = defaultTemplates
      .filter((t) => !deletedIds.includes(t.id))
      .map((t) => overrides[t.id] ?? t)
    const customs = customList.filter((t) => !deletedIds.includes(t.id))
    return [...customs, ...builtIns]
  }, [customList, deletedIds, overrides])

  const row = data.selected
    ? data.rows.find((r) => r.id === data.selected)
    : data.rows.find((r) => r.stage === "Template Lock")
  const selectedRow = data.selected
    ? data.rows.find((r) => r.id === data.selected)
    : undefined
  const selectedPreferred =
    selectedRow?.preferredTemplate &&
    allTemplates.some((t) => t.name === selectedRow.preferredTemplate)
      ? selectedRow.preferredTemplate
      : undefined
  const setRef = useRef(setLocked)
  useEffect(() => {
    setRef.current = setLocked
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

  function openAdd() {
    setIsNew(true)
    setEditing({
      id: "",
      name: "",
      tag: "Custom",
      slides: "10 slides",
      audience: "Stakeholders",
      desc: "Custom HTML presentation template.",
      html: STARTER_HTML,
      isCustom: true,
    })
  }

  function openEdit(t: HtmlTemplate) {
    setIsNew(false)
    setEditing({ ...t })
  }

  function saveTemplate() {
    if (!editing) return
    const trimmedName = editing.name.trim()
    if (!trimmedName) {
      toast.error("Template name is required.")
      return
    }
    if (!editing.html.trim()) {
      toast.error("HTML code cannot be empty.")
      return
    }
    if (isNew) {
      const created: HtmlTemplate = {
        ...editing,
        id: slugId(trimmedName),
        name: trimmedName,
        tag: editing.tag.trim() || "Custom",
        slides: editing.slides.trim() || "10 slides",
        audience: editing.audience.trim() || "Stakeholders",
        desc: editing.desc.trim(),
        isCustom: true,
      }
      setCustomList([created, ...customList])
      toast.success(`Added "${created.name}"`)
    } else if (editing.isCustom) {
      setCustomList(
        customList.map((item) =>
          item.id === editing.id
            ? {
                ...editing,
                name: trimmedName,
                tag: editing.tag.trim() || "Custom",
                slides: editing.slides.trim() || "10 slides",
                audience: editing.audience.trim() || "Stakeholders",
                desc: editing.desc.trim(),
              }
            : item
        )
      )
      toast.success(`Updated "${trimmedName}"`)
    } else {
      setOverrides({
        ...overrides,
        [editing.id]: {
          ...editing,
          name: trimmedName,
          tag: editing.tag.trim() || "Custom",
          slides: editing.slides.trim() || "10 slides",
          audience: editing.audience.trim() || "Stakeholders",
          desc: editing.desc.trim(),
          isCustom: false,
        },
      })
      toast.success(`Updated "${trimmedName}"`)
    }
    setEditing(null)
  }

  function confirmDelete() {
    if (!deleteTarget) return
    if (deleteTarget.isCustom) {
      setCustomList(customList.filter((item) => item.id !== deleteTarget.id))
    } else {
      setDeletedIds([...deletedIds, deleteTarget.id])
    }
    if (locked === deleteTarget.name) {
      const fallback = allTemplates.find((t) => t.id !== deleteTarget.id)
      if (fallback) setLocked(fallback.name)
    }
    toast.success(`Deleted "${deleteTarget.name}"`)
    setDeleteTarget(null)
  }

  function resetDefaults() {
    setDeletedIds([])
    setOverrides({})
    toast.success("Restored built-in templates.")
  }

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

  const visibleTemplates = allTemplates.filter((t) =>
    (t.name + " " + t.tag + " " + t.audience).toLowerCase().includes(q)
  )

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={openAdd} className="gap-1.5 rounded-full">
            <PlusIcon className="size-4" />
            <span>Add HTML Template</span>
          </Button>
          {(deletedIds.length > 0 || Object.keys(overrides).length > 0) && (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-muted-foreground"
              onClick={resetDefaults}
            >
              <RotateCcwIcon className="size-3.5" />
              <span>Reset defaults</span>
            </Button>
          )}
        </div>
        <Button
          id="dispatch-canvas-btn"
          className="h-10 rounded-full px-5"
          onClick={() => {
            if (!row)
              return toast("Approve minutes in Proposals & Decks first.")
            if (!read(data.user, "integration4", true))
              return toast("Enable Canvas in Integrations.")
            setConfirmDispatch(true)
          }}
        >
          Send Locked to Canvas
        </Button>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visibleTemplates.map((t) => (
          <article key={t.id}>
            <Panel
              className={
                "h-full " + (locked === t.name ? "border-primary" : "")
              }
            >
              <div className="flex items-center justify-between gap-2">
                <Tag
                  className={
                    locked === t.name ? "bg-[#e6f4ea] text-[#165b31]" : ""
                  }
                >
                  {locked === t.name ? "Locked & Approved" : t.tag}
                </Tag>
                <div className="flex items-center gap-1">
                  <span className="mr-1 text-xs text-muted-foreground">
                    {t.slides}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label={`Edit ${t.name}`}
                    onClick={() => openEdit(t)}
                  >
                    <PencilIcon className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 text-destructive hover:text-destructive"
                    aria-label={`Delete ${t.name}`}
                    onClick={() => setDeleteTarget(t)}
                  >
                    <Trash2Icon className="size-3.5" />
                  </Button>
                </div>
              </div>

              {/* Mini HTML Thumbnail Preview */}
              <div className="overflow-hidden rounded-lg border bg-muted">
                <div className="relative aspect-[16/9] w-full overflow-hidden">
                  <iframe
                    title={`${t.name} thumbnail`}
                    sandbox=""
                    srcDoc={t.html}
                    className="pointer-events-none h-[200%] w-[200%] origin-top-left scale-50 border-0"
                  />
                </div>
              </div>

              <div>
                <h2 className="text-lg font-semibold">{t.name}</h2>
                <p className="text-xs font-medium text-primary">{t.audience}</p>
              </div>
              <p className="flex-1 text-muted-foreground">{t.desc}</p>
              <Separator />
              <div className="flex flex-wrap gap-2">
                <Button
                  className="lock-btn rounded-full aria-pressed:bg-sidebar"
                  aria-pressed={locked === t.name}
                  onClick={() => setLocked(t.name)}
                >
                  {locked === t.name ? "Locked" : "Lock & Approve"}
                </Button>
                <Button
                  variant="outline"
                  className="preview-btn gap-1.5"
                  onClick={() => setPreview(t)}
                >
                  <EyeIcon className="size-3.5" />
                  <span>Preview</span>
                </Button>
              </div>
            </Panel>
          </article>
        ))}
      </div>

      {/* Live HTML Preview Dialog */}
      <Dialog
        open={!!preview}
        onOpenChange={(open) => {
          if (!open) setPreview(null)
        }}
      >
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{preview?.name}</DialogTitle>
            <DialogDescription>{preview?.desc}</DialogDescription>
          </DialogHeader>
          {preview && (
            <Tabs defaultValue="preview" className="space-y-3">
              <TabsList>
                <TabsTrigger value="preview" className="gap-1.5">
                  <EyeIcon className="size-3.5" />
                  Preview
                </TabsTrigger>
                <TabsTrigger value="code" className="gap-1.5">
                  <Code2Icon className="size-3.5" />
                  HTML Code
                </TabsTrigger>
              </TabsList>
              <TabsContent value="preview">
                <div className="overflow-hidden rounded-lg border bg-background">
                  <iframe
                    title={`${preview.name} preview`}
                    sandbox=""
                    srcDoc={preview.html}
                    className="h-[420px] w-full border-0"
                  />
                </div>
              </TabsContent>
              <TabsContent value="code">
                <pre className="max-h-[420px] overflow-auto rounded-lg border bg-muted p-4 font-mono text-xs">
                  {preview.html}
                </pre>
              </TabsContent>
            </Tabs>
          )}
          <DialogFooter className="gap-2">
            {preview && (
              <Button
                variant="outline"
                onClick={() => {
                  const current = preview
                  setPreview(null)
                  openEdit(current)
                }}
              >
                <PencilIcon className="mr-1.5 size-3.5" />
                Edit HTML
              </Button>
            )}
            <Button onClick={() => setPreview(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add / Edit HTML Template Dialog */}
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>
              {isNew ? "Add HTML Template" : `Edit "${editing?.name}"`}
            </DialogTitle>
            <DialogDescription>
              Paste your HTML &amp; CSS slide design below. The live preview
              updates instantly (scripts are disabled in sandboxed preview).
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="tpl-name">Template name</Label>
                    <Input
                      id="tpl-name"
                      placeholder="e.g. Modern Pitch Deck"
                      value={editing.name}
                      onChange={(e) =>
                        setEditing({ ...editing, name: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tpl-tag">Tag</Label>
                    <Input
                      id="tpl-tag"
                      placeholder="e.g. Sales"
                      value={editing.tag}
                      onChange={(e) =>
                        setEditing({ ...editing, tag: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="tpl-audience">Audience</Label>
                    <Input
                      id="tpl-audience"
                      placeholder="e.g. VP & C-Suite"
                      value={editing.audience}
                      onChange={(e) =>
                        setEditing({ ...editing, audience: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tpl-slides">Slide count</Label>
                    <Input
                      id="tpl-slides"
                      placeholder="e.g. 12 slides"
                      value={editing.slides}
                      onChange={(e) =>
                        setEditing({ ...editing, slides: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tpl-desc">Description</Label>
                  <Input
                    id="tpl-desc"
                    placeholder="Short description of this design"
                    value={editing.desc}
                    onChange={(e) =>
                      setEditing({ ...editing, desc: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tpl-html">HTML Design Code</Label>
                  <Textarea
                    id="tpl-html"
                    value={editing.html}
                    onChange={(e) =>
                      setEditing({ ...editing, html: e.target.value })
                    }
                    className="h-64 resize-y font-mono text-xs"
                    placeholder="<!DOCTYPE html>..."
                  />
                </div>
              </div>

              <div className="flex flex-col space-y-2">
                <Label className="flex items-center gap-1.5">
                  <EyeIcon className="size-3.5 text-primary" />
                  Live Preview
                </Label>
                <div className="flex-1 overflow-hidden rounded-lg border bg-muted">
                  <iframe
                    title="Live HTML template preview"
                    sandbox=""
                    srcDoc={editing.html}
                    className="h-full min-h-[380px] w-full border-0"
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={saveTemplate}>
              {isNew ? "Create Template" : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      {deleteTarget && (
        <Confirm
          title={`Delete "${deleteTarget.name}"?`}
          description={
            deleteTarget.isCustom
              ? "This custom HTML template will be permanently removed."
              : "This built-in template will be hidden. You can restore it anytime using Reset defaults."
          }
          close={() => setDeleteTarget(null)}
          accept={async () => {
            confirmDelete()
          }}
        />
      )}

      {confirmDispatch && row && (
        <Confirm
          title="Build presentation?"
          description={
            "Lock " +
            locked +
            " for " +
            row.title +
            " and build the presentation on the server."
          }
          close={() => setConfirmDispatch(false)}
          accept={dispatch}
        />
      )}
    </>
  )
}
