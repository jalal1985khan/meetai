import { chromium } from "playwright-core"
import { createRequire } from "node:module"
import assert from "node:assert/strict"
const req = createRequire(process.cwd() + "/package.json")
const { encode } = await import(req.resolve("next-auth/jwt"))
assert.equal(
  process.env.DATABASE_URL,
  "postgresql://meettest@127.0.0.1:55648/postgres"
)
const db = new (req("@prisma/client").PrismaClient)()
const user = await db.user.create({
  data: {
    name: "Alex Taylor",
    email: "profile-" + Date.now() + "@example.invalid",
  },
})
const url = "http://127.0.0.1:3268"
const salt = "authjs.session-token"
const token = await encode({
  token: { id: user.id, name: user.name, sub: user.id },
  salt,
  secret: "local-meet-test-only",
})
const browser = await chromium.launch({ channel: "chrome", headless: true })
const p = await browser.newPage()
await p.context().addCookies([{ name: salt, value: token, url }])
const meetings = []
try {
  for (const [index, title] of [
    "Customer feedback and planning",
    "Research interview",
    "Product launch review",
    "Quarterly strategy",
  ].entries()) {
    const m = await db.meeting.create({
      data: {
        userId: user.id,
        title,
        status:
          index === 1 ? "awaiting_consent" : index === 0 ? "failed" : "ready",
        meetUrl: "https://zoom.us/j/" + "a".repeat(110),
      },
    })
    meetings.push(m)
    if (index !== 1) {
      const person = await db.participant.create({
        data: { meetingId: m.id, speakerLabel: "A", displayName: "Casey" },
      })
      await db.transcriptSegment.create({
        data: {
          meetingId: m.id,
          participantId: person.id,
          seq: 1,
          text: "The launch is planned for Friday.",
          startAt: new Date(),
          endAt: new Date(),
        },
      })
    }
    if (index > 1)
      await db.meetingDocument.create({
        data: {
          meetingId: m.id,
          body: "# Meeting",
          approvedAt: new Date(),
          template: index === 3 ? "Editorial" : null,
          lockedAt: index === 3 ? new Date() : null,
        },
      })
  }

  p.setDefaultTimeout(7000)
  const errors = []
  p.on("pageerror", (error) => errors.push(error.message))
  await p.goto(url + "/dashboard")
  await p.locator("header").getByRole("button", { name: "Account menu" }).click()
  await p.getByRole("menuitem", { name: "Profile & Privacy" }).click()
  await p.waitForURL(url + "/account")
  for (const width of [320, 390, 1440]) {
    await p.setViewportSize({ width, height: 960 })
    await p.reload()
    await p.evaluate(() => document.fonts.ready)
    await p.screenshot({
      path: "/private/tmp/meetdeck/profile" + width + ".png",
      fullPage: true,
    })
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width
    )
  }
  const summary = p.locator('[data-pref="summary"]')
  assert(await summary.isChecked())
  await summary.click()
  await p.getByText("Note preference saved.").waitFor()
  await p.reload()
  assert(!(await summary.isChecked()))
  await p.goto(url + "/settings")
  const auto = p.getByRole("checkbox", { name: /Auto-generate MOM/ })
  assert(!(await auto.isChecked()))
  await auto.click()
  await p.getByRole("button", { name: "Save Changes" }).click()
  await p.getByText("Changes saved.").waitFor()
  await p.goto(url + "/account")
  assert(await summary.isChecked())
  await p.getByRole("searchbox").fill("retention")
  assert.equal(await p.locator("main section:visible").count(), 1)
  await p.getByRole("searchbox").fill("")
  const pending = p.waitForEvent("download")
  await p.locator("#export-data-btn").click()
  const file = await pending
  const payload = JSON.parse(
    await (await import("node:fs/promises")).readFile(await file.path(), "utf8")
  )
  assert.equal(payload.email, user.email)
  assert.equal(payload.meetings.length, 4)
  assert(payload.meetings.every((m) => m.userId === user.id))
  assert.equal(payload.meetings.flatMap((m) => m.segments).length, 3)
  assert(!payload.accounts)

  await p.locator("#delete-account-btn").click()
  await p.getByRole("button", { name: "Cancel", exact: true }).click()
  assert(await db.user.findUnique({ where: { id: user.id } }))
  await p.locator("#header-signout-btn").click()
  await p.waitForURL(url + "/")
  assert.equal((await p.request.get(url + "/api/account/export")).status(), 401)
  assert.deepEqual(errors, [])
  console.log("PASS profile, preferences, export, cancel delete, logout")
} finally {
  await browser.close()
  await db.auditEvent.deleteMany({ where: { actorId: user.id } })
  await db.user.delete({ where: { id: user.id } })
  await db.$disconnect()
}
