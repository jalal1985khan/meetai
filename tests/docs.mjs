import http from "node:http"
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
    accounts: {
      create: {
        provider: "google",
        providerAccountId: "fixture-user",
        type: "oidc",
      },
    },
    email: "profile-" + Date.now() + "@example.invalid",
  },
})
const url = "http://localhost:3268"
const salt = "authjs.session-token"
const token = await encode({
  token: { id: user.id, name: user.name, sub: user.id },
  salt,
  secret: "local-meet-test-only",
})
const browser = await chromium.launch({ channel: "chrome", headless: true })
const p = await browser.newPage()
await p.context().addCookies([{ name: salt, value: token, url }])
p.setDefaultTimeout(9000)
try {
  const other = await db.meeting.create({
    data: {
      userId: user.id,
      title: "Google Docs test",
      status: "ready",
      meetUrl: "https://meet.google.com/abc-defg-hij",
      state: { create: { summary: "Private review minutes" } },
    },
  })
  const id = other.id
  const endpoint = url + "/api/meetings/" + id + "/google-docs"
  assert.equal(
    (
      await p.request.post(endpoint, { data: { action: "export", version: 0 } })
    ).status(),
    409
  )
  await p.route("https://accounts.google.com/**", async (route) => {
    const request = new URL(route.request().url())
    assert(request.searchParams.get("scope").includes("drive.file"))
    assert(request.searchParams.get("code_challenge"))
    assert.equal(request.searchParams.get("access_type"), "offline")
    const callback = new URL(request.searchParams.get("redirect_uri"))
    callback.searchParams.set("state", request.searchParams.get("state"))
    callback.searchParams.set("code", "fixture-user")
    await route.fulfill({
      status: 302,
      headers: { location: callback.toString() },
    })
  })
  await p.goto(url + "/dashboard?view=integrations")
  await p.getByText("Connect Google Docs", { exact: true }).click()
  await p.getByText("Configure automatic export", { exact: true }).waitFor()
  console.log("PASS consent and callback")
  await p.goto(url + "/settings")
  const automatic = p.getByRole("checkbox", { name: /Auto-create Google Doc/ })
  assert(!(await automatic.isChecked()))
  await automatic.click()
  await p.getByText("Save Changes", { exact: true }).click()
  await p.getByText("Changes saved.").waitFor()
  await p.reload()
  assert(await automatic.isChecked())
  const mock = http
    .createServer((req, res) => {
      req.resume()
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summary: "Review the Friday launch.",
                }),
              },
            },
          ],
        })
      )
    })
    .listen(3269, "127.0.0.1")
  try {
    const created = await p.request.post(url + "/api/meetings", {
      data: {
        meetUrl: "https://meet.google.com/abc-defg-hij",
        sourceMode: "browser_capture",
      },
    })
    const autoId = (await created.json()).meeting.id
    const path = url + "/api/meetings/" + autoId
    assert(
      (
        await p.request.post(path + "/start", { data: { consented: true } })
      ).ok()
    )
    const now = new Date().toISOString()
    assert(
      (
        await p.request.post(path + "/transcript", {
          data: {
            text: "Please review the launch scheduled for Friday.",
            speakerLabel: "Alex",
            startAt: now,
            endAt: now,
          },
        })
      ).ok()
    )
    assert((await p.request.post(path + "/stop")).ok())
    for (let attempt = 0; attempt < 80; attempt++) {
      const doc = await db.meetingDocument.findUnique({
        where: { meetingId: autoId },
      })
      if (doc?.googleDocHash) {
        assert(doc.googleDocId)
        assert.match(doc.body, /Friday launch/)
        console.log("PASS automatic post-meeting Google Doc")
        break
      }
      if (attempt === 79) assert.fail("No automatic export")
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  } finally {
    mock.close()
  }
  await p.goto(url + "/meetings/" + id)
  await p.getByText("Create Google Doc", { exact: true }).click()
  await p.getByText("Open Google Doc", { exact: true }).waitFor()
  const record = await db.meetingDocument.findUniqueOrThrow({
    where: { meetingId: id },
  })
  assert(record.googleDocId)
  const push = await p.request.post(endpoint, {
    data: { action: "export", body: "Overwrite", version: record.version },
  })
  assert.equal(push.status(), 409)
  await p.getByText("Import Google edits", { exact: true }).click()
  await p.getByRole("button", { name: "Confirm", exact: true }).click()
  await p.waitForFunction(() =>
    document.querySelector("textarea")?.value.includes("Google reviewer")
  )
  const revised = await db.meetingDocument.findUniqueOrThrow({
    where: { meetingId: id },
  })
  assert.match(revised.body, /Private review minutes/)
  assert.equal(revised.googleDocId, record.googleDocId)
  assert.equal(
    (
      await p.request.post(endpoint, {
        data: {
          action: "export",
          body: revised.body + " reviewed",
          version: revised.version,
        },
      })
    ).status(),
    200
  )
  await p.reload()
  await p.getByText("Approve minutes", { exact: true }).click()
  await p.getByText("Boardroom", { exact: true }).waitFor()
  const locked = await db.meetingDocument.findUniqueOrThrow({
    where: { meetingId: id },
  })
  assert.equal(
    (
      await p.request.post(endpoint, {
        data: { action: "import", version: locked.version },
      })
    ).status(),
    409
  )
  assert.equal((await fetch(endpoint, { method: "POST" })).status, 401)
  await p.request.delete(url + "/api/account/google-docs")
  assert.equal(
    (await db.user.findUniqueOrThrow({ where: { id: user.id } }))
      .autoGoogleDocs,
    false
  )
  console.log(
    "PASS refresh, review, conflict, approval, access control and disconnect"
  )
} catch (e) {
  console.log(
    new URL(p.url()).pathname,
    (await p.locator("body").innerText()).slice(-420)
  )
  throw e
} finally {
  await browser.close()
  await db.user.delete({ where: { id: user.id } })
  await db.$disconnect()
}
