# Meeting assistant

First Things records browser meetings, saves timestamped transcripts and turns reviewed minutes into editable PowerPoint files.

## Stack

- Next.js App Router (UI + API)
- shadcn/ui (Base Nova)
- PostgreSQL + Prisma
- Auth.js (Google OAuth)

## Setup

1. Copy `.env.example` to `.env` and set Google OAuth credentials plus `AUTH_SECRET`.
2. Start Postgres: `docker compose up -d`
3. `pnpm db:generate && pnpm db:push`
4. `pnpm dev`

Google redirect URI: `http://localhost:3000/api/auth/callback/google`

shadcn MCP is configured in `.cursor/mcp.json`. Enable the server in Cursor Settings if tools do not appear.

## Meeting workflow

Join the call in a separate browser tab. Paste its HTTPS link, confirm disclosure, then share that tab with audio. Start the microphone separately for your own voice. Stop capture in the app when the call ends. The URL associates the session with the meeting and does not start a bot.

Remote speaker numbers are local to each clip. Check names against the transcript before approval. Open the saved meeting, edit the minutes, approve the document and lock Editorial or Boardroom. Canvas builds the PPTX inside the app. Reopening removes the old PPTX. Native sharing needs a browser and operating system that support sharing files.

Use an OpenRouter key in OPENAI_API_KEY with OPENAI_BASE_URL=https://openrouter.ai/api/v1 and OPENAI_MODEL=openai/gpt-5.4-mini. With an empty ELEVENLABS_API_KEY the app uses OpenRouter Scribe v2. A direct ElevenLabs key selects Scribe v3 by default. Set these separately in each deployment. Existing installations without either workflow table can apply prisma/meeting-workflow.sql once instead of pushing the entire schema.

## Usage controls

See .env.example for daily UTC limits. Budget reservations count failed attempts. Text units are UTF-8 prompt bytes plus 3,072 reserved output tokens and 256 overhead units. Audio limits count clips and bytes. These are safeguards, not billing measurements. Set a separate provider key spending limit. Paid rolling notes are opt-in. A meeting allows three final attempts per UTC day, at most one per 30-second window. Oversized prompts are rejected without truncating saved transcripts.

## Local browser regression

Use a disposable local Postgres cluster on port 55648 with role meettest, a local Chrome installation, and the app dependencies installed. Never use this test secret on a public server. Set DATABASE_URL in both terminals. Use an isolated database only.

```sh
export DATABASE_URL=postgresql://meettest@127.0.0.1:55648/postgres
node_modules/.bin/prisma db push
node_modules/.bin/next build --webpack
AUTH_SECRET=local-meet-test-only AUTH_URL=http://127.0.0.1:3268 OPENAI_API_KEY=fixture OPENAI_MODEL=gpt-5.4-mini OPENAI_BASE_URL=http://127.0.0.1:3269 ELEVENLABS_API_KEY=fixture node_modules/.bin/next start -H 127.0.0.1 -p 3268
```

In the second terminal from the project root:

```sh
export DATABASE_URL=postgresql://meettest@127.0.0.1:55648/postgres
runner=$(mktemp -d)
npm install --prefix "$runner" playwright-core@1.66.1
cp tests/meeting.mjs "$runner/meeting.mjs"
TEST_DECK_PATH="$runner/result.pptx" node "$runner/meeting.mjs"
```

This test uses a synthetic session, submits two transcript speakers via the API and serves a local model fixture. It checks consent, stopping, review, template approval, PPTX download, cross-account and anonymous access, origin rejection and concurrent budget enforcement.

### Email and speaker review

Use Edit speaker beside an utterance to enter a name or select an existing participant. This preserves the original text. Reopen approved minutes before making corrections. Check saved draft text separately because changing a speaker does not rewrite reviewed content.

For direct delivery, configure RESEND_API_KEY and MEETING_EMAIL_FROM with a verified sender. Email PPTX requires confirmation and sends the locked presentation only. Duplicate requests for the same recipient and version are limited to one per UTC day. The service allows ten attempts per account and 100 globally per UTC day. An accepted request does not guarantee inbox delivery.

For local mail checks, add `NODE_OPTIONS=--require=./tests/mail-fixture.cjs RESEND_API_KEY=local-fixture MEETING_EMAIL_FROM=fixture@example.invalid` to the test server environment and `MAIL_FIXTURE=true` to the test runner. This intercepts mail requests, validates the PPTX attachment and checks duplicate rejection.

## Google Docs review

Apply `prisma/google-docs.sql` after the meeting workflow migration and regenerate Prisma Client. Enable the Google Docs API for the Google OAuth client configured in the app. Allow the [per-file drive.file scope](https://developers.google.com/workspace/docs/api/auth) and register the existing Auth.js redirect URI, for example `http://localhost:3000/api/auth/callback/google`. Use the same origin in AUTH_URL and the browser.

Sign in with Google and choose **Integrations → Connect Google Docs** using the same account. Turn on **Settings → Auto-create Google Doc for manual review** and save to export minutes after successful summaries. Automatic export skips existing drafts. If export fails, open the completed meeting and retry manually.

Use **Create Google Doc** or **Update Google Doc** to send the draft. Use **Import Google edits** before approval. Only the text of a single tab is synchronized. Accept suggestions first. Use Markdown headings for slide structure. Tables, embedded media, and multiple tabs are unsupported. Replacing text may change formatting. Reopen an approved draft before syncing again. The approved local snapshot feeds the presentation.

Disconnecting removes the app's stored Google access and refresh tokens and stops automatic exports. Existing Google files remain in Drive. To revoke Google's grant, use your Google account permissions.

The isolated test in `tests/docs.mjs` uses a temporary database and a server started with `tests/docs-fixture.cjs` preloaded. Never use the fixture with production credentials.
