// Only preload in an isolated Next.js test process.
if (
  process.env.RESEND_API_KEY !== "local-fixture" ||
  process.env.AUTH_URL !== "http://127.0.0.1:3268"
)
  throw Error("Test settings required")
const original = globalThis.fetch
globalThis.fetch = async function (input, options) {
  const url = new URL(input.url ?? input)
  if (url.hostname !== "api.resend.com") return original(input, options)
  const data = await new Request(input, options).json()
  const file = data.attachments?.[0]
  if (
    data.to?.[0] !== "test@example.invalid" ||
    file?.filename !== "minutes.pptx" ||
    !file.content.startsWith("UEs")
  )
    return Response.json({ error: "Invalid test attachment" }, { status: 400 })
  return Response.json({ id: "local-only" })
}
