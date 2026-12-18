import assert from "node:assert/strict"
import fs from "node:fs/promises"
import { createRequire } from "node:module"
import { chromium } from "playwright-core"

if (
  !/^postgresql:\/\/meettest@127\.0\.0\.1:55648\/postgres$/.test(
    process.env.DATABASE_URL ?? ""
  )
) {
  throw Error("Use an isolated test cluster")
}

const req = createRequire(process.cwd() + "/package.json")
const { encode } = await import(req.resolve("next-auth/jwt"))
const db = new (req("@prisma/client").PrismaClient)()

const url = "http://127.0.0.1:3268"
const salt = "authjs.session-token"
const secret = "local-meet-test-only"

const user = await db.user.create({
  data: {
    name: "Wiring Verifier",
    email: "wiring-" + Date.now() + "@example.invalid",
    accounts: {
      create: {
        provider: "google",
        providerAccountId: "wiring-google-" + Date.now(),
        type: "oidc",
        refresh_token: "test-refresh-token",
        scope: "https://www.googleapis.com/auth/drive.file",
      },
    },
  },
})

const token = await encode({
  token: { id: user.id, name: user.name, sub: user.id },
  salt,
  secret,
})

const browser = await chromium.launch({ channel: "chrome", headless: true })
const p = await browser.newPage({ viewport: { width: 1440, height: 940 } })
p.setDefaultTimeout(15000)
await p.context().addCookies([{ name: salt, value: token, url }])

const pageErrors = []
const nativeButtonWarnings = []
p.on("pageerror", (e) => pageErrors.push(e.message))
p.on("console", (msg) => {
  if (msg.type() === "error" || msg.type() === "warning") {
    const text = msg.text()
    if (/nativeButton|non-native/i.test(text)) {
      nativeButtonWarnings.push(text)
    }
  }
})

const card = (title) => p.locator('[data-slot="card"]', { hasText: title })

try {
  // 1. R3: Active sidebar state on /dashboard?view=overview + zero nativeButton warnings
  await p.goto(url + "/dashboard?view=overview")
  await p.waitForLoadState("load")

  const dashNav = p.locator('#primary-nav a[href="/dashboard"]')
  assert.notEqual(
    await dashNav.getAttribute("data-active"),
    null,
    "Dashboard nav link should be active on /dashboard?view=overview"
  )
  assert.equal(
    await p.locator('#primary-nav a[href="/dashboard?view=calls"]').getAttribute("data-active"),
    null
  )

  // Open sidebar Account menu and header Account menu to verify zero Base UI nativeButton warnings
  await p.locator('[data-slot="sidebar"]').getByRole("button", { name: "Account menu" }).click()
  await p.getByRole("menuitem", { name: "Profile & Privacy" }).waitFor()
  await p.getByRole("menuitem", { name: "Sign out" }).waitFor()
  await p.keyboard.press("Escape")
  await p.locator('[data-slot="dropdown-menu-content"]').waitFor({ state: "detached" })

  await p.locator("header").getByRole("button", { name: "Account menu" }).click()
  await p.getByRole("menuitem", { name: "Profile & Privacy" }).waitFor()
  await p.getByRole("menuitem", { name: "Sign out" }).waitFor()
  await p.keyboard.press("Escape")
  await p.locator('[data-slot="dropdown-menu-content"]').waitFor({ state: "detached" })

  assert.deepEqual(
    nativeButtonWarnings,
    [],
    "Expected zero Base UI nativeButton warnings"
  )
  console.log("PASS R3: /dashboard?view=overview active nav & zero nativeButton warnings")

  // 2. R1 Empty-state KPIs, charts, and Copilot (401 unauth + empty DB response)
  const capturedCard = card("Meetings Captured")
  assert.match(await capturedCard.innerText(), /\b0\b/)
  assert.match(await capturedCard.innerText(), /0 PPTs saved to workspace/)

  const minutesCard = card("Minutes & Decks")
  assert.match(await minutesCard.innerText(), /0 min/)
  assert.match(await minutesCard.innerText(), /0 awaiting Google Doc review/)

  const activityCard = card("Pipeline Activity")
  const activityText = await activityCard.innerText()
  assert(!activityText.includes("254"), "Hardcoded 254 mock minutes must not appear")
  assert(!activityText.includes("191 min"), "Hardcoded 191 min must not appear")
  assert.match(activityText, /0 min/)

  const copilotCard = card("Meeting Copilot")
  const copilotInitial = await copilotCard.innerText()
  assert(
    !copilotInitial.includes("Summarize key decisions and prepare the deck."),
    "Fake hardcoded initial Copilot user turn must be removed"
  )

  const unauthCopilot = await fetch(url + "/api/copilot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Hello" }),
  })
  assert.equal(unauthCopilot.status, 401)

  const [emptyCopilotRes] = await Promise.all([
    p.waitForResponse(
      (res) =>
        res.url() === url + "/api/copilot" && res.request().method() === "POST"
    ),
    (async () => {
      await copilotCard.getByPlaceholder("Ask about a meeting...").fill("What meetings do I have?")
      await copilotCard.getByRole("button", { name: "Send message" }).click()
    })(),
  ])
  assert.equal(emptyCopilotRes.status(), 200)
  const emptyCopilotJson = await emptyCopilotRes.json()
  assert.match(emptyCopilotJson.reply, /no.*meetings|don't have any meetings/i)
  await copilotCard.getByText(/don't have any meetings|no.*meetings/i).waitFor()
  console.log("PASS R1 empty KPIs/charts & Copilot unauth/empty state")

  // 3. R1 & R4 Controls persistence: Template, autoSummary, Meeting Listeners, QuickJoinBar
  const listenerCard = card("Connect Meeting Listener")
  await listenerCard.locator('[data-slot="select-trigger"]').nth(1).click()
  await p.getByRole("option", { name: /ROI & Business Case/ }).click()

  const savedTemplate = await p.evaluate(
    (uid) => localStorage.getItem("first-things:" + uid + ":template"),
    user.id
  )
  assert.equal(savedTemplate, JSON.stringify("ROI & Business Case"))

  // Open QuickJoinBar and verify synced Template + autoSummary PATCH persistence
  const quickInput = p.getByLabel("Quick join meeting link")
  await quickInput.fill("https://zoom.us/j/777888")
  const quickPopover = p.locator('[data-slot="popover-content"][data-open]')
  await quickPopover.waitFor()
  assert.match(
    await quickPopover.locator('[data-slot="select-trigger"]').nth(1).innerText(),
    /ROI & Business Case/
  )

  const quickAutoMom = quickPopover.getByRole("checkbox", {
    name: /Auto-generate MOM/,
  })
  assert(await quickAutoMom.isChecked())
  await Promise.all([
    p.waitForResponse(
      (res) =>
        res.url() === url + "/api/account/notes" &&
        res.request().method() === "PATCH"
    ),
    quickAutoMom.click(),
  ])
  assert(!(await quickAutoMom.isChecked()))
  await p.keyboard.press("Escape")
  await quickPopover.waitFor({ state: "detached" })

  // Reload and verify autoSummary persisted to DB & synced to Dashboard checkbox
  await p.reload()
  await p.waitForLoadState("load")
  const dashAutoMom = card("Connect Meeting Listener").getByRole("checkbox", {
    name: /Auto-generate MOM/,
  })
  assert(!(await dashAutoMom.isChecked()))

  // Toggle Auto-MOM back ON in Dashboard
  await Promise.all([
    p.waitForResponse(
      (res) =>
        res.url() === url + "/api/account/notes" &&
        res.request().method() === "PATCH"
    ),
    dashAutoMom.click(),
  ])
  assert(await dashAutoMom.isChecked())
  await p.reload()
  assert(
    await card("Connect Meeting Listener")
      .getByRole("checkbox", { name: /Auto-generate MOM/ })
      .isChecked()
  )

  // Meeting Listeners mode selector -> Transcript Only + Paused across reload
  const listenersCard = card("Meeting Listeners")
  const gmeetRow = listenersCard
    .locator("div.flex.items-center.justify-between")
    .filter({ hasText: "Google Meet" })
  await gmeetRow.getByRole("button").click()
  await Promise.all([
    p.waitForResponse(
      (res) =>
        res.url() === url + "/api/account/notes" &&
        res.request().method() === "PATCH"
    ),
    p.locator('[data-slot="popover-content"][data-open]').getByRole("button", { name: "Transcript Only" }).click(),
  ])
  await p.locator('[data-slot="popover-content"]').waitFor({ state: "detached" })
  assert(
    !(await card("Connect Meeting Listener")
      .getByRole("checkbox", { name: /Auto-generate MOM/ })
      .isChecked())
  )

  const zoomRow = listenersCard
    .locator("div.flex.items-center.justify-between")
    .filter({ hasText: "Zoom" })
  await zoomRow.getByRole("button").click()
  await p.locator('[data-slot="popover-content"][data-open]').getByRole("button", { name: "Paused" }).click()
  await p.locator('[data-slot="popover-content"]').waitFor({ state: "detached" })

  await p.reload()
  await p.waitForLoadState("load")
  const gmeetRowReloaded = card("Meeting Listeners")
    .locator("div.flex.items-center.justify-between")
    .filter({ hasText: "Google Meet" })
  const zoomRowReloaded = card("Meeting Listeners")
    .locator("div.flex.items-center.justify-between")
    .filter({ hasText: "Zoom" })
  await gmeetRowReloaded.getByText("Transcript Only", { exact: true }).waitFor()
  await zoomRowReloaded.getByText("Paused", { exact: true }).waitFor()

  // Restore Auto-MOM on Google Meet & Zoom so listeners are active for Start Listening tests
  await gmeetRowReloaded.getByRole("button").click()
  await Promise.all([
    p.waitForResponse(
      (res) =>
        res.url() === url + "/api/account/notes" &&
        res.request().method() === "PATCH"
    ),
    p.locator('[data-slot="popover-content"][data-open]').getByRole("button", { name: "Auto-MOM" }).click(),
  ])
  await p.locator('[data-slot="popover-content"]').waitFor({ state: "detached" })
  await zoomRowReloaded.getByRole("button").click()
  await p.locator('[data-slot="popover-content"][data-open]').getByRole("button", { name: "Auto-MOM" }).click()
  await p.locator('[data-slot="popover-content"]').waitFor({ state: "detached" })
  console.log("PASS R1/R4 template, autoSummary & Meeting Listeners persistence + sync")

  // 4. R1 & R4 Start Listening sends `template` in POST /api/meetings (Dashboard & QuickJoinBar)
  await card("Connect Meeting Listener")
    .locator('[data-slot="select-trigger"]')
    .nth(1)
    .click()
  await p.getByRole("option", { name: /Quick Renewal/ }).click()
  await p.locator("#meeting-url").fill("https://meet.google.com/abc-defg-hij")

  const [dashCreateRes] = await Promise.all([
    p.waitForResponse(
      (res) =>
        res.url() === url + "/api/meetings" && res.request().method() === "POST"
    ),
    p.waitForURL("**/meetings/**"),
    card("Connect Meeting Listener")
      .getByRole("button", { name: "Start Listening" })
      .click(),
  ])
  const dashReqBody = dashCreateRes.request().postDataJSON()
  assert.equal(dashReqBody.template, "Quick Renewal")
  assert.equal(dashCreateRes.status(), 201)
  const dashMeetingId = new URL(p.url()).pathname.split("/").at(-1)
  assert.equal(
    (await db.meeting.findUniqueOrThrow({ where: { id: dashMeetingId } })).template,
    "Quick Renewal"
  )

  await p.goto(url + "/dashboard")
  await p.waitForLoadState("load")
  await p.getByLabel("Quick join meeting link").fill("https://zoom.us/j/999000")
  const qjPopover = p.locator('[data-slot="popover-content"][data-open]')
  await qjPopover.locator('[data-slot="select-trigger"]').nth(1).click()
  await p.getByRole("option", { name: /Technical Scope/ }).click()

  const [qjCreateRes] = await Promise.all([
    p.waitForResponse(
      (res) =>
        res.url() === url + "/api/meetings" && res.request().method() === "POST"
    ),
    p.waitForURL("**/meetings/**"),
    qjPopover.getByRole("button", { name: "Start Listening" }).click(),
  ])
  const qjReqBody = qjCreateRes.request().postDataJSON()
  assert.equal(qjReqBody.template, "Technical Scope Proposal")
  assert.equal(qjCreateRes.status(), 201)
  const qjMeetingId = new URL(p.url()).pathname.split("/").at(-1)
  assert.equal(
    (await db.meeting.findUniqueOrThrow({ where: { id: qjMeetingId } })).template,
    "Technical Scope Proposal"
  )

  // Clean up those 2 temporary meetings before deterministic seeded dataset
  await db.meeting.deleteMany({
    where: { id: { in: [dashMeetingId, qjMeetingId] } },
  })
  console.log("PASS R1/R4 POST /api/meetings template payload & DB persistence")

  // 5. Seed multi-stage meetings across date ranges for R1 & R2
  const nowMs = Date.now()
  const day = 86_400_000
  await db.meeting.create({
    data: {
      userId: user.id,
      title: "Pending Discovery Call",
      status: "awaiting_consent",
      meetUrl: "https://meet.google.com/pen-ding-001",
      createdAt: new Date(nowMs - 1 * day),
    },
  })
  await db.meeting.create({
    data: {
      userId: user.id,
      title: "Live Architecture Sync",
      status: "live",
      meetUrl: "https://zoom.us/j/111222333",
      startedAt: new Date(nowMs - 25 * 60_000),
      createdAt: new Date(nowMs - 25 * 60_000),
    },
  })
  const mReview = await db.meeting.create({
    data: {
      userId: user.id,
      title: "Q4 Budget Review",
      status: "ready",
      meetUrl: "https://meet.google.com/bud-getq-004",
      startedAt: new Date(nowMs - 3 * day),
      endedAt: new Date(nowMs - 3 * day + 30 * 60_000),
      createdAt: new Date(nowMs - 3 * day),
      state: { create: { summary: "Approved Q4 marketing budget of $50k." } },
      decisions: {
        create: {
          title: "Approve $50k budget",
          description: "Unanimous sign-off for Q4 campaign.",
          confidence: 0.95,
          status: "confirmed",
        },
      },
      actionItems: {
        create: {
          task: "Send budget sheet to finance",
          confidence: 0.9,
          status: "confirmed",
        },
      },
      document: { create: { body: "# Q4 Budget Review\nApproved $50k." } },
    },
  })
  const pReview = await db.participant.create({
    data: { meetingId: mReview.id, speakerLabel: "A", displayName: "Dana" },
  })
  await db.transcriptSegment.create({
    data: {
      meetingId: mReview.id,
      participantId: pReview.id,
      seq: 1,
      text: "We agreed to approve the $50k Q4 budget.",
      startAt: new Date(nowMs - 3 * day),
      endAt: new Date(nowMs - 3 * day + 60_000),
    },
  })

  const mTemplateLock = await db.meeting.create({
    data: {
      userId: user.id,
      title: "Security Compliance Audit",
      status: "ready",
      template: "Technical Scope Proposal",
      meetUrl: "https://teams.microsoft.com/l/meetup-join/sec-audit",
      startedAt: new Date(nowMs - 15 * day),
      endedAt: new Date(nowMs - 15 * day + 40 * 60_000),
      createdAt: new Date(nowMs - 15 * day),
      document: {
        create: {
          body: "# Security Audit\nApproved controls.",
          approvedAt: new Date(nowMs - 15 * day + 45 * 60_000),
        },
      },
    },
  })

  await db.meeting.create({
    data: {
      userId: user.id,
      title: "Enterprise Renewal Deck",
      status: "ready",
      template: "Quick Renewal",
      meetUrl: "https://zoom.us/j/444555666",
      startedAt: new Date(nowMs - 45 * day),
      endedAt: new Date(nowMs - 45 * day + 50 * 60_000),
      createdAt: new Date(nowMs - 45 * day),
      document: {
        create: {
          body: "# Enterprise Renewal\nLocked slides.",
          approvedAt: new Date(nowMs - 45 * day + 55 * 60_000),
          lockedAt: new Date(nowMs - 45 * day + 60 * 60_000),
          template: "Quick Renewal",
          deck: Buffer.from("PK-test-pptx"),
        },
      },
    },
  })

  await p.goto(url + "/dashboard")
  await p.waitForLoadState("load")

  // R2 Date-range filtering: Default "Last 30 days" -> 4 meetings, 95 min, 0 PPT Saved, 1 Doc Review
  assert.match(await card("Meetings Captured").innerText(), /\b4\b/)
  assert.match(await card("Minutes & Decks").innerText(), /\b95 min\b/)
  const tableCard = card("Saved Meetings, Review Docs & PPTs")
  assert.equal(await tableCard.getByText("Enterprise Renewal Deck").count(), 0)
  assert.equal(await tableCard.getByText("Security Compliance Audit").count(), 1)

  // Switch to "Last 7 days" -> 3 meetings, 55 min
  await p.getByRole("button", { name: "Last 30 days" }).click()
  await p.locator('[data-slot="popover-content"][data-open]').getByRole("button", { name: "Last 7 days" }).click()
  await p.keyboard.press("Escape")
  await p.locator('[data-slot="popover-content"]').waitFor({ state: "detached" })
  assert.match(await card("Meetings Captured").innerText(), /\b3\b/)
  assert.match(await card("Minutes & Decks").innerText(), /\b55 min\b/)
  assert.equal(await tableCard.getByText("Security Compliance Audit").count(), 0)

  // Switch to "All time" -> 5 meetings, 145 min, 1 PPT Saved
  await p.getByRole("button", { name: "Last 7 days" }).click()
  await p.locator('[data-slot="popover-content"][data-open]').getByRole("button", { name: "All time" }).click()
  await p.keyboard.press("Escape")
  await p.locator('[data-slot="popover-content"]').waitFor({ state: "detached" })
  assert.match(await card("Meetings Captured").innerText(), /\b5\b/)
  assert.match(await card("Meetings Captured").innerText(), /1 PPT saved to workspace/)
  assert.match(await card("Minutes & Decks").innerText(), /\b145 min\b/)
  assert.equal(await tableCard.getByText("Enterprise Renewal Deck").count(), 1)
  console.log("PASS R2 date-range filter updates KPIs, charts & table rows")

  // R2 Overview Export dropdown (JSON via /api/account/export & CSV)
  await p.getByRole("button", { name: "Export", exact: true }).first().click()
  const [jsonDownload] = await Promise.all([
    p.waitForEvent("download"),
    p.getByRole("menuitem", { name: "Export Account Data (JSON)" }).click(),
  ])
  const exportedJson = JSON.parse(await fs.readFile(await jsonDownload.path(), "utf8"))
  assert.equal(exportedJson.email, user.email)
  assert.equal(exportedJson.meetings.length, 5)

  await p.getByRole("button", { name: "Export", exact: true }).first().click()
  const [csvDownload] = await Promise.all([
    p.waitForEvent("download"),
    p.getByRole("menuitem", { name: "Export Meetings Summary (CSV)" }).click(),
  ])
  const exportedCsv = await fs.readFile(await csvDownload.path(), "utf8")
  assert.match(exportedCsv, /Title,Platform,Stage,Speakers,Template,Date/)
  assert.match(exportedCsv, /Enterprise Renewal Deck/)
  console.log("PASS R2 Overview Export dropdown (JSON /api/account/export & CSV)")

  // R1 "Pending" stage filter & row action gating
  await tableCard.locator('[data-slot="select-trigger"]').click()
  await p.getByRole("option", { name: "Pending" }).click()
  assert.equal(await tableCard.getByText("Pending Discovery Call").count(), 1)
  assert.equal(await tableCard.getByText("Enterprise Renewal Deck").count(), 0)

  await tableCard.locator('[data-slot="select-trigger"]').click()
  await p.getByRole("option", { name: /^All/ }).click()

  const rowActionExpectations = [
    ["Pending Discovery Call", ["Open meeting"], ["Choose template", "Download PPT", "Send Email"]],
    ["Q4 Budget Review", ["Open meeting"], ["Choose template", "Download PPT", "Send Email"]],
    ["Security Compliance Audit", ["Open meeting", "Choose template"], ["Download PPT", "Send Email"]],
    ["Enterprise Renewal Deck", ["Open meeting", "Download PPT", "Send Email"], ["Choose template"]],
  ]
  for (const [title, expected, forbidden] of rowActionExpectations) {
    const row = tableCard.locator("tbody tr", { hasText: title })
    await row.getByRole("button", { name: "Open menu" }).click()
    for (const label of expected) {
      await p.getByRole("menuitem", { name: label, exact: true }).waitFor()
    }
    for (const label of forbidden) {
      assert.equal(
        await p.getByRole("menuitem", { name: label, exact: true }).count(),
        0,
        `${title} should not show ${label}`
      )
    }
    await p.keyboard.press("Escape")
  await quickPopover.waitFor({ state: "detached" })
    await p.locator('[data-slot="dropdown-menu-content"]').waitFor({ state: "detached" })
  }
  console.log("PASS R1 Pending stage filter & row action gating")

  // R1 Meeting Copilot DB-grounded query & clickable navigation link
  const copilot = card("Meeting Copilot")
  const [copilotRes] = await Promise.all([
    p.waitForResponse(
      (res) =>
        res.url() === url + "/api/copilot" && res.request().method() === "POST"
    ),
    (async () => {
      await copilot.getByPlaceholder("Ask about a meeting...").fill("What was decided in Q4 Budget Review?")
      await copilot.getByRole("button", { name: "Send message" }).click()
    })(),
  ])
  assert.equal(copilotRes.status(), 200)
  const copilotData = await copilotRes.json()
  assert.equal(copilotData.matchedMeetingId, mReview.id)
  assert.match(copilotData.reply, /Approve \$50k budget|Q4 Budget Review/i)
  await copilot.locator(`a[href*="${mReview.id}"]`).waitFor()
  console.log("PASS R1 Meeting Copilot DB-grounded reply & navigation link")

  // R1 End-to-End Pipeline CTAs navigate to real workflows
  const pipelineCard = card("End-to-End Pipeline")
  await pipelineCard.getByRole("button", { name: /4\. Template/ }).click()
  await Promise.all([
    p.waitForURL(`**/dashboard?view=templates&meeting=${mTemplateLock.id}`, {
      waitUntil: "commit",
    }),
    pipelineCard.getByRole("button", { name: "Lock & Send to Canvas" }).click(),
  ])

  await p.goto(url + "/dashboard")
  await p.waitForLoadState("load")
  const pipelineReloaded = card("End-to-End Pipeline")
  await pipelineReloaded.getByRole("button", { name: /3\. Manual Review/ }).click()
  await pipelineReloaded.getByRole("button", { name: "Approve Document" }).click()
  await p.waitForURL(`**/meetings/${mReview.id}#review`, {
    waitUntil: "commit",
  })
  console.log("PASS R1 End-to-End Pipeline CTA workflow navigation")

  // 6. R4 Integrations & Email Sequences
  await p.goto(url + "/dashboard?view=integrations")
  await p.waitForLoadState("load")

  for (const placeholder of ["HubSpot CRM", "Google Calendar"]) {
    const c = card(placeholder)
    assert.match(await c.innerText(), /Coming soon/)
    const btn = c.getByRole("button", { name: "Coming soon" })
    assert(await btn.isDisabled())
  }

  if (!process.env.MAIL_FIXTURE) {
    const gmailCard = card("Gmail / Email Delivery")
    assert.match(await gmailCard.innerText(), /Not configured/)
    await gmailCard.getByRole("button", { name: "Connect" }).click()
    await p.getByText(/RESEND_API_KEY.*MEETING_EMAIL_FROM/).waitFor()
  }

  // Canvas PPT Builder toggle persists to localStorage
  const canvasCard = card("Canvas PPT Builder")
  await canvasCard.getByRole("button", { name: "Disable" }).click()
  assert.equal(
    await p.evaluate(
      (uid) => localStorage.getItem("first-things:" + uid + ":integration4"),
      user.id
    ),
    "false"
  )
  await canvasCard.getByRole("button", { name: "Connect" }).click()
  assert.equal(
    await p.evaluate(
      (uid) => localStorage.getItem("first-things:" + uid + ":integration4"),
      user.id
    ),
    "true"
  )

  // Google Docs connected -> Disconnect via DELETE /api/account/google-docs
  const docsCard = card("Google Docs")
  assert.match(await docsCard.innerText(), /Connected/)
  await docsCard.getByRole("button", { name: "Disconnect" }).click()
  await Promise.all([
    p.waitForResponse(
      (res) =>
        res.url() === url + "/api/account/google-docs" &&
        res.request().method() === "DELETE"
    ),
    p.getByRole("button", { name: "Confirm" }).click(),
  ])
  await docsCard.getByRole("button", { name: "Connect Google Docs" }).waitFor()

  // Email view: server env notice & + New Sequence without undefined text
  await p.goto(url + "/dashboard?view=email")
  await p.waitForLoadState("load")
  if (!process.env.MAIL_FIXTURE) {
    await p.getByText(/RESEND_API_KEY.*MEETING_EMAIL_FROM/).waitFor()
  }
  await p.getByRole("button", { name: "+ New Sequence" }).click()
  await p.getByLabel("Subject").fill("Custom follow-up check")
  await p.getByRole("button", { name: "Confirm" }).click()
  await p.getByText("Custom follow-up check").waitFor()
  assert.equal(
    await p.getByText("undefined", { exact: true }).count(),
    0,
    "Custom sequence step must not render undefined"
  )
  console.log("PASS R4 Integrations & Email Sequences")

  assert.deepEqual(pageErrors, [], "Expected zero uncaught page errors")
  console.log("PASS workspace-wiring full acceptance suite")
} catch (error) {
  console.log("FAILURE URL:", p.url())
  console.log((await p.locator("body").innerText()).slice(0, 800))
  throw error
} finally {
  await browser.close()
  await db.auditEvent.deleteMany({ where: { actorId: user.id } })
  await db.user.delete({ where: { id: user.id } })
  await db.$disconnect()
}
