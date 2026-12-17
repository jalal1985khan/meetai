import { auth } from "@/auth"
import { redirect } from "next/navigation"

import { DangerZone } from "@/components/settings/danger-zone"
import { PrivacyForm } from "@/components/settings/privacy-form"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import {
  CardContent,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { isLlmConfigured } from "@/lib/providers/llm"

export default async function SettingsPage() {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/?auth=required")
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-medium tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Profile comes from Google. Privacy controls and deletion live here.
        </p>
      </div>
      <Card id="profile">
        <CardHeader>
          <CardTitle>Your profile</CardTitle>
          <CardDescription>
            Your name, email, and photo are synced from your Google account.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <Avatar size="lg">
            <AvatarImage src={session.user.image ?? undefined} alt="" />
            <AvatarFallback>
              {session.user.name?.trim().charAt(0).toUpperCase() || "U"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium">
              {session.user.name ?? "Google account"}
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {session.user.email}
            </p>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>AI notes</CardTitle>
          <CardDescription>
            {isLlmConfigured()
              ? "Live extract and the post-meeting summary are enabled."
              : "Set GEMINI_API_KEY or OPENAI_API_KEY in the server environment, then restart the app."}
          </CardDescription>
        </CardHeader>
      </Card>
      <PrivacyForm />
      <DangerZone />
    </div>
  )
}
