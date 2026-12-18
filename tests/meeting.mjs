import { chromium } from "playwright-core"
if (
  !/^postgresql:\/\/meettest@127\.0\.0\.1:55648\/postgres$/.test(
    process.env.DATABASE_URL ?? ""
  )
)
  throw Error("Use an isolated test cluster")
import { createRequire } from "node:module"
import http from "node:http"
import assert from "node:assert/strict"
const req = createRequire(process.cwd() + "/package.json")
const { encode } = await import(req.resolve("next-auth/jwt"))
const db = new (req("@prisma/client").PrismaClient)()
const user = await db.user.create({ data: { name: "Browser Test" } })
const url = "http://127.0.0.1:3268"
const salt = "authjs.session-token"
const token = await encode({
  token: { id: user.id, name: user.name, sub: user.id },
  salt,
  secret: "local-meet-test-only",
})
let count = 0
const mock = http
  .createServer(async (req, res) => {
    let raw = ""
    for await (const chunk of req) raw += chunk
    const body = JSON.parse(raw)
    count++
    assert.equal(body.max_completion_tokens, 3072)
    assert.match(raw, /Mira/)
    assert.match(raw, /Finn/)
    res.end(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                summary: "Mira and Finn discussed launch timing.",
              }),
            },
          },
        ],
      })
    )
  })
  .listen(3269, "127.0.0.1")
const browser = await chromium.launch({ channel: "chrome", headless: true })
const p = await browser.newPage()
p.setDefaultTimeout(60000)
await p.context().addCookies([{ name: salt, value: token, url }])
const click = (name) => p.getByRole("button", { name, exact: true }).click()
try {
  await p.goto(url + "/dashboard")
  await p.waitForLoadState("load")
  await p.locator("#meeting-url").fill("https://zoom.us/j/123456")
  await p.getByText("Start Listening", { exact: true }).click()
  await click("Start transcribing")
  await p.getByText("Share meeting tab audio", { exact: true }).waitFor()
  const dismissMic = p.getByRole("button", { name: "Not now", exact: true })
  if (await dismissMic.isVisible().catch(() => false)) await dismissMic.click()
  const api = url + "/api" + new URL(p.url()).pathname
  console.log("consent ok", api)
  for (const speakerLabel of ["Mira", "Finn"]) {
    const now = new Date().toISOString()
    const result = await p.request.post(api + "/transcript", {
      data: {
        speakerLabel,
        text: "Discuss launch timing",
        startAt: now,
        endAt: now,
      },
    })
    assert.equal(result.status(), 200)
  }
  assert.equal(
    (
      await p.request.post(api + "/stop", {
        headers: { origin: "https://unrelated.invalid" },
      })
    ).status(),
    403
  )
  if (process.env.TEST_MANUAL_SUMMARY === "true") {
    const saved = await p.request.patch(url + "/api/account/notes", {
      data: { preference: "summary", enabled: false },
    })
    assert.equal(saved.status(), 200)
  }
  await click("Stop")
  await p.getByRole("alertdialog").getByText("Stop", { exact: true }).click()
  if (process.env.TEST_MANUAL_SUMMARY === "true") {
    const id = api.split("/").at(-1)
    for (let i = 0; i < 100; i++) {
      const result = await db.meeting.findUniqueOrThrow({
        where: { id },
        include: { segments: true },
      })
      if (result.status === "ready") {
        assert.equal(result.segments.length, 2)
        assert.equal(count, 0)
        break
      }
      if (i === 99) assert.fail("Meeting did not finish")
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    console.log(
      "PASS automatic summary off, both transcript segments preserved"
    )
    const manual = await p.request.post(api + "/summarize")
    assert(manual.ok())
    await p.goto(url + "/meetings/" + id)
  }
  const editor = p.getByLabel("Meeting minutes", { exact: true })
  await editor.waitFor()
  assert.match(await editor.inputValue(), /Mira and Finn/)
  await p.getByRole("button", { name: "Edit speaker" }).first().click()
  await p.getByLabel("Speaker name").fill("Mira Test")
  await click("Save speaker")
  await p.getByText("Mira Test", { exact: true }).waitFor()
  await editor.fill("# Plan\n## Next steps\nApproved test content")
  await click("Preview minutes")
  await p.getByRole("heading", { name: "Next steps", exact: true }).waitFor()
  await click("Edit minutes")
  assert.match(await editor.inputValue(), /Approved test content/)
  await click("Approve minutes")
  if (process.env.STITCH_TEMPLATE === "true") {
    const detailUrl = p.url()
    await p.getByText("Boardroom", { exact: true }).waitFor()
    await p.goto(url + "/dashboard")
    await p.getByText("Choose template", { exact: true }).click()
    const template = p
      .locator("article")
      .filter({ hasText: "Technical Scope Proposal" })
    await template.locator(".lock-btn").click()

    await p.locator("#dispatch-canvas-btn").click()
    await click("Confirm")
    await p.waitForURL("**/dashboard?view=decks")
    await p
      .getByText(/Technical Scope Proposal .*Locked/)
      .first()
      .waitFor()
    await p.goto(detailUrl)
  } else {
    await click("Boardroom")
    await click("Approve & lock · Build in Canvas")
  }
  await p.getByText("Download PPTX", { exact: true }).waitFor()
  if (process.env.MAIL_FIXTURE === "true") {
    await p.getByLabel("Recipient email").fill("test@example.invalid")

    await click("Email PPTX")
    await click("Confirm")
    await p
      .getByText("Mail service accepted the presentation for delivery.")
      .waitFor()
    await click("Email PPTX")
    await click("Confirm")
    await p.getByText(/already requested/).waitFor()
  }
  await p.goto(url + "/dashboard")
  const errors = []
  p.on("pageerror", (e) => errors.push(e.message))
  const navLinks = p.locator(
    '#primary-nav a, [aria-label="Delivery and setup navigation"] a'
  )
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 940 })
    for (let i = 0; i < 7; i++) {
      if (i) {
        if (width < 768) await p.locator("#open-nav-btn").click()
        await Promise.all([
          p.waitForNavigation(),
          navLinks.nth(i).click(),
        ])
      }
      await p.evaluate(() => document.fonts.ready)
      if (width >= 768) {
        await p.waitForFunction(
          () => document.querySelectorAll("#primary-nav").length === 1
        )
        assert.equal(await p.locator("#primary-nav a").count(), 4)
        assert.equal(
          await p
            .locator('[aria-label="Delivery and setup navigation"] a')
            .count(),
          3
        )
        assert.equal(await navLinks.count(), 7)
      }
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width
      )
      if (i === 1) {
        await p
          .locator("#panel-mom")
          .getByText(/Approved test content/)
          .waitFor()
        await p.locator("#tab-raw").click()
        await p
          .locator("#panel-raw")
          .getByText(/Mira Test/)
          .waitFor()
      }
      if (i === 3) {
        await p.locator(".preview-btn").first().click()
        await p.getByRole("dialog").waitFor()
        await p.keyboard.press("Escape")
      }
    }
    await p.goto(url + "/dashboard")
  }
  assert.deepEqual(errors, [])
  const download = p.waitForEvent("download")
  await p.getByText("Download PPT", { exact: true }).click()
  await (
    await download
  ).saveAs(process.env.TEST_DECK_PATH ?? "test-output.pptx")
  assert.equal(count, 1)
  assert.equal((await fetch(api + "/document")).status, 401)
  const other = await encode({
    token: { id: "other", name: "Other" },
    salt,
    secret: "local-meet-test-only",
  })
  assert.equal(
    (
      await fetch(api + "/document", {
        headers: { cookie: salt + "=" + other },
      })
    ).status,
    404
  )
  const key = "text:" + user.id + ":" + new Date().toISOString().slice(0, 10)
  await db.aiBudget.update({ where: { key }, data: { used: 200000 } })
  const denied = await Promise.all(
    Array.from({ length: 4 }, () => p.request.post(api + "/summarize"))
  )
  assert(denied.every((r) => r.status() === 429))
  assert.equal(count, 1)
  console.log("PASS dashboard through download, one AI request")
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(0, 520))
  throw e
} finally {
  await browser.close()
  mock.close()
  await db.user.delete({ where: { id: user.id } })
  await db.$disconnect()
}
