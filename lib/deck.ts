import PptxGenJS from "pptxgenjs"

export async function buildDeck(body: string, template: string) {
  const ppt = new PptxGenJS()
  ppt.layout = "LAYOUT_WIDE"
  const dark = [
    "Boardroom",
    "Technical Scope Proposal",
    "Agency Retainer",
  ].includes(template)
  const accent =
    (
      {
        "Technical Scope Proposal": "78C8FF",
        "Agency Retainer": "FF9988",
        "Quick Renewal": "126A46",
        "ROI & Business Case": "1B4D89",
      } as Record<string, string>
    )[template] ?? (dark ? "F5B749" : "C94528")
  const ink = dark ? "FAF8F5" : "241914"
  let heading = "Meeting minutes",
    page = 0
  function slide(title: string, content: string) {
    const s = ppt.addSlide()
    s.background = { color: dark ? "241914" : "FAF8F5" }
    s.addText("FIRST THINGS     /     " + String(++page).padStart(2, "0"), {
      x: 0.8,
      y: 0.55,
      w: 11,
      h: 0.4,
      color: accent,
      bold: true,
      fontSize: 15,
    })
    s.addText(title, {
      x: 0.8,
      y: 1.3,
      w: 11.7,
      h: 1.5,
      fontSize: 36,
      color: ink,
      bold: true,
      fit: "shrink",
    })
    s.addText(content, {
      x: 0.8,
      y: 3,
      w: 11.6,
      h: 3.8,
      fontSize: 22,
      color: ink,
      fit: "shrink",
      valign: "top",
    })
  }
  let content = "",
    needsSlide = false
  function flush() {
    if (content.trim() || needsSlide) slide(heading, content.trim())
    content = ""
    needsSlide = false
  }
  for (const line of body.split("\n")) {
    if (/^#{1,2} /.test(line) && line.length < 180) {
      flush()
      heading = line.replace(/^#+ /, "")
      if (line.startsWith("# ")) slide(heading, "")
      else needsSlide = true
      continue
    }
    for (const chunk of line.match(/[\s\S]{1,420}/gu) ?? []) {
      if (content.length + chunk.length > 520 || content.split("\n").length > 7)
        flush()
      content += chunk + "\n"
    }
  }
  flush()
  if (!page) slide(heading, "")
  return new Uint8Array(
    (await ppt.write({ outputType: "arraybuffer" })) as ArrayBuffer
  )
}
