import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { signInWithGoogle, signInWithMicrosoft } from "@/app/actions/auth"
import {
  isGoogleAuthConfigured,
  isMicrosoftAuthConfigured,
} from "@/lib/auth-config"
import { LoginOptions } from "@/components/login-options"
import styles from "./login.module.css"

export const metadata = { title: "First Things – Login" }

const steps = [
  [
    "record_voice_over",
    "1. Multi-Speaker Transcript & MOM",
    "Captures each speaker and summarizes key outcomes when the call ends.",
  ],
  [
    "fact_check",
    "2. Document Review & Template Lock",
    "Approve the review doc and lock a slide template before design begins.",
  ],
  [
    "slideshow",
    "3. Canvas PPT & Email Delivery",
    "Saves the finished .pptx to your dashboard with download and email options.",
  ],
]

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ auth?: string; error?: string }>
}) {
  const params = await searchParams
  const googleReady = isGoogleAuthConfigured()
  const microsoftReady = isMicrosoftAuthConfigured()
  return (
    <div className={styles.login}>
      <section className={styles.brand}>
        <header>
          <div>
            <svg
              className="h-8 w-8 flex-none"
              viewBox="6 6 108 108"
              aria-hidden="true"
            >
              <clipPath id="brand-mark">
                <path
                  clipRule="evenodd"
                  fillRule="evenodd"
                  d="M0 0H120V120H0Z M47 60a13 13 0 1 0 26 0a13 13 0 1 0 -26 0Z"
                ></path>
              </clipPath>
              <g fill="#FAF8F5" clipPath="url(#brand-mark)">
                <ellipse cx="60" cy="36" rx="12" ry="24"></ellipse>
                <ellipse
                  cx="60"
                  cy="36"
                  rx="12"
                  ry="24"
                  transform="rotate(60 60 60)"
                ></ellipse>
                <ellipse
                  cx="60"
                  cy="36"
                  rx="12"
                  ry="24"
                  transform="rotate(120 60 60)"
                ></ellipse>
                <ellipse
                  cx="60"
                  cy="36"
                  rx="12"
                  ry="24"
                  transform="rotate(180 60 60)"
                ></ellipse>
                <ellipse
                  cx="60"
                  cy="36"
                  rx="12"
                  ry="24"
                  transform="rotate(240 60 60)"
                ></ellipse>
                <ellipse
                  cx="60"
                  cy="36"
                  rx="12"
                  ry="24"
                  transform="rotate(300 60 60)"
                ></ellipse>
              </g>
              <circle cx="60" cy="60" r="9" fill="#EB6344"></circle>
            </svg>
            First Things
          </div>
          <Badge className="border-none">Meeting → Doc → PPT</Badge>
        </header>
        <div className={styles.workflow}>
          <h1>From live meeting to approved deck.</h1>
          <p>
            Transcribe multi-speaker calls, review meeting minutes, lock your
            template, and save the finished presentation to your dashboard.
          </p>
          <div className={styles.steps}>
            {steps.map(([icon, title, body]) => (
              <Card className="flex-row text-inherit ring-0" key={icon}>
                <span className={styles.icon} aria-hidden="true">
                  {icon}
                </span>
                <div>
                  <strong>{title}</strong>
                  <p>{body}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
        <small>Confirm participant consent before capturing a meeting.</small>
      </section>
      <main>
        <Card className={styles.card + " ring-0"}>
          <div>
            <h2>Sign in to your workspace</h2>
            <p>
              Access your call transcripts, review docs, and Canvas PPT decks.
            </p>
          </div>
          {params.error ? (
            <p role="alert">
              Sign-in did not complete. Try again or contact your workspace
              administrator.
            </p>
          ) : !googleReady && !microsoftReady ? (
            <p role="alert">
              Sign-in is unavailable. Ask your administrator to configure a
              sign-in provider.
            </p>
          ) : params.auth === "required" ? (
            <p role="status">Sign in to open your meetings.</p>
          ) : null}
          <div className={styles.providers}>
            <form action={signInWithGoogle}>
              <Button
                type="submit"
                variant="outline"
                className="h-auto"
                disabled={!googleReady}
                title={
                  !googleReady ? "Google sign-in is not configured" : undefined
                }
              >
                <svg
                  className="h-4 w-4 flex-none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#4285F4"
                    d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.8c2.2-2.1 3.6-5.1 3.6-8.8z"
                  ></path>
                  <path
                    fill="#34A853"
                    d="M12 24c3.2 0 6-1.1 8-2.9l-3.8-3c-1.1.7-2.5 1.2-4.2 1.2-3.2 0-6-2.2-7-5.1H1.1v3.1C3.1 21.3 7.2 24 12 24z"
                  ></path>
                  <path
                    fill="#FBBC05"
                    d="M5 14.2c-.2-.7-.4-1.5-.4-2.2s.1-1.5.4-2.2V6.7H1.1C.4 8.2 0 10 0 12s.4 3.8 1.1 5.3L5 14.2z"
                  ></path>
                  <path
                    fill="#EA4335"
                    d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.2 0 3.1 2.7 1.1 6.7L5 9.8c1-2.9 3.8-5 7-5z"
                  ></path>
                </svg>
                Google
              </Button>
            </form>
            <form action={signInWithMicrosoft}>
              <Button
                type="submit"
                variant="outline"
                className="h-auto"
                disabled={!microsoftReady}
                title={
                  !microsoftReady
                    ? "Microsoft sign-in is not configured"
                    : undefined
                }
              >
                <svg
                  className="h-4 w-4 flex-none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path fill="#F25022" d="M1 1h10v10H1z"></path>
                  <path fill="#7FBA00" d="M13 1h10v10H13z"></path>
                  <path fill="#00A4EF" d="M1 13h10v10H1z"></path>
                  <path fill="#FFB900" d="M13 13h10v10H13z"></path>
                </svg>
                Microsoft
              </Button>
            </form>
          </div>
          <LoginOptions contact={process.env.WORKSPACE_ACCESS_EMAIL} />
        </Card>
      </main>
    </div>
  )
}
