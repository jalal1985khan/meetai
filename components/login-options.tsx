"use client"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"

import { useState } from "react"
import styles from "@/app/login.module.css"

export function LoginOptions({ contact }: { contact?: string }) {
  const [message, setMessage] = useState("")
  return (
    <>
      <div className={styles.divider}>or continue with email</div>
      <div className={styles.fields} aria-describedby="password-status">
        <div>
          <Label htmlFor="login-email">Work Email</Label>
          <Input
            id="login-email"
            type="email"
            placeholder="you@company.com"
            disabled
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <Button
              variant="link"
              className="h-auto p-0"
              type="button"
              onClick={() =>
                setMessage(
                  "Reset your password with the account provider you use to sign in."
                )
              }
            >
              Forgot password?
            </Button>
          </div>
          <div className="relative">
            <Input
              id="login-password"
              type="password"
              disabled
              placeholder="••••••••••••"
            />
            <span className={styles.icon} aria-hidden="true">
              visibility
            </span>
          </div>
        </div>
        <Label>
          <Checkbox disabled />
          Keep me signed in for 14 days
        </Label>
        <Button type="button" disabled className={styles.submit}>
          Sign In to Dashboard
          <span className={styles.icon} aria-hidden="true">
            arrow_forward
          </span>
        </Button>
        <p id="password-status">
          Password sign-in is unavailable. Use a provider above.
        </p>
      </div>
      <footer>
        New to First Things?{" "}
        {contact ? (
          <a
            href={
              "mailto:" +
              contact +
              "?subject=First%20Things%20workspace%20access"
            }
          >
            Request workspace access
          </a>
        ) : (
          <Button
            variant="link"
            className="h-auto p-0"
            type="button"
            onClick={() =>
              setMessage(
                "Ask your workspace administrator for access, then sign in with your work account."
              )
            }
          >
            Request workspace access
          </Button>
        )}
        <p role="status">{message}</p>
      </footer>
    </>
  )
}
