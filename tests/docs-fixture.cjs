if (
  process.env.AUTH_GOOGLE_ID !== "fixture" ||
  process.env.AUTH_URL !== "http://localhost:3268" ||
  process.env.DATABASE_URL !== "postgresql://meettest@127.0.0.1:55648/postgres"
)
  throw Error("Use only with isolated test credentials")
const originalFetch = globalThis.fetch
const docs = new Map()
const { randomUUID, generateKeyPairSync, sign } =
  process.getBuiltinModule("node:crypto")
const key = generateKeyPairSync("rsa", { modulusLength: 2048 })
const issuer = "https://accounts.google.com"
const scope = "openid email profile https://www.googleapis.com/auth/drive.file"
const pack = (value) => Buffer.from(JSON.stringify(value)).toString("base64url")
globalThis.fetch = async function (input, init) {
  const url = new URL(input.url ?? input)
  if (url.hostname === "accounts.google.com") {
    return Response.json({
      issuer,
      userinfo_endpoint: "https://openidconnect.googleapis.com/v1/userinfo",
      authorization_endpoint: issuer + "/o/oauth2/v2/auth",
      token_endpoint: "https://oauth2.googleapis.com/token",
      jwks_uri: "https://www.googleapis.com/oauth2/v3/certs",
      code_challenge_methods_supported: ["S256"],
    })
  }
  if (url.hostname === "www.googleapis.com")
    return Response.json({
      keys: [
        {
          ...key.publicKey.export({ format: "jwk" }),
          kid: "fixture",
          alg: "RS256",
        },
      ],
    })
  if (url.hostname === "oauth2.googleapis.com") {
    const params = new URLSearchParams(await new Request(input, init).text())
    if (params.get("grant_type") === "refresh_token")
      return Response.json({
        access_token: "refreshed",
        expires_in: 3600,
        token_type: "Bearer",
      })
    const now = Math.floor(Date.now() / 1000)
    const data =
      pack({ alg: "RS256", kid: "fixture" }) +
      "." +
      pack({
        iss: issuer,
        aud: "fixture",
        sub: params.get("code"),
        email: "example@example.invalid",
        email_verified: true,
        name: "Test",
        iat: now,
        exp: now + 3600,
      })
    return Response.json({
      access_token: "expired",
      refresh_token: "test-refresh",
      token_type: "Bearer",
      scope,
      expires_in: 5,
      id_token:
        data +
        "." +
        sign("sha256", Buffer.from(data), key.privateKey).toString("base64url"),
    })
  }
  if (url.hostname !== "docs.googleapis.com") return originalFetch(input, init)
  const request = new Request(input, init)
  if (request.headers.get("authorization") !== "Bearer refreshed")
    return Response.json({}, { status: 401 })
  if (url.pathname === "/v1/documents") {
    const documentId = randomUUID()
    docs.set(documentId, { text: "", revision: 1 })
    return Response.json({ documentId })
  }
  const id = url.pathname.split("/").pop().split(":")[0]
  const doc = docs.get(id)
  if (!doc) return Response.json({}, { status: 404 })
  if (request.method === "GET")
    return Response.json({
      revisionId: String(doc.revision),
      tabs: [
        {
          documentTab: {
            body: {
              content: [
                { sectionBreak: {} },
                {
                  paragraph: {
                    elements: [{ textRun: { content: doc.text + "\n" } }],
                  },
                },
              ],
            },
          },
        },
      ],
    })
  const payload = await request.json()
  if (payload.writeControl.requiredRevisionId !== String(doc.revision))
    return Response.json({}, { status: 400 })
  doc.text = payload.requests.at(-1).insertText.text
  if (doc.revision === 1) doc.text += "\nGoogle reviewer added this."
  doc.revision++
  return Response.json({ documentId: id })
}
