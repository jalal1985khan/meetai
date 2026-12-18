"use client"
import { Suspense } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { signOutAction } from "@/app/actions/auth"
import {
  ChevronsUpDownIcon,
  HistoryIcon,
  LogOutIcon,
  SettingsIcon,
  UserIcon,
} from "lucide-react"
export const destinations = [
  ["Dashboard", "/dashboard", "home"],
  ["Calendar", "/dashboard?view=calendar", "calendar_month"],
  ["Recent Calls", "/dashboard?view=calls", "record_voice_over"],
  ["Proposals & Decks", "/dashboard?view=decks", "description"],
  ["Templates", "/dashboard?view=templates", "note_stack"],
  ["Email Sequences", "/dashboard?view=email", "mail"],
  ["Integrations", "/dashboard?view=integrations", "extension"],
  ["Settings", "/settings", "settings"],
]
const primaryNav = destinations.slice(0, 5)
const deliveryNav = destinations.slice(5)

function SidebarNavGroups({ active }: { active: string }) {
  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel className="text-xs tracking-wider text-sidebar-foreground/60 uppercase">
          Workspace
        </SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu id="primary-nav" aria-label="Main navigation">
            {primaryNav.map(([label, href, icon]) => (
              <SidebarMenuItem key={href}>
                <SidebarMenuButton
                  tooltip={label}
                  render={<a href={href} />}
                  isActive={active === href}
                  className="h-10 gap-3 rounded-md px-3 font-medium data-active:bg-primary data-active:font-semibold data-active:text-white"
                >
                  <span aria-hidden className="symbol">
                    {icon}
                  </span>
                  <span>{label}</span>
                </SidebarMenuButton>
                {label === "Proposals & Decks" && (
                  <SidebarMenuBadge className="bg-sidebar-accent text-sidebar-accent-foreground">
                    PPT
                  </SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      <SidebarGroup>
        <SidebarGroupLabel className="text-xs tracking-wider text-sidebar-foreground/60 uppercase">
          Delivery &amp; Setup
        </SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu aria-label="Delivery and setup navigation">
            {deliveryNav.map(([label, href, icon]) => (
              <SidebarMenuItem key={href}>
                <SidebarMenuButton
                  tooltip={label}
                  render={<a href={href} />}
                  isActive={active === href}
                  className="h-10 gap-3 rounded-md px-3 font-medium data-active:bg-primary data-active:font-semibold data-active:text-white"
                >
                  <span aria-hidden className="symbol">
                    {icon}
                  </span>
                  <span>{label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </>
  )
}

function SidebarNavWithSearchParams({ path }: { path: string }) {
  const params = useSearchParams()
  const view = params.get("view")
  const active =
    path === "/dashboard" && view && view !== "overview"
      ? path + "?view=" + view
      : path.startsWith("/meetings/")
        ? destinations[1][1]
        : path
  return <SidebarNavGroups active={active} />
}

export function AppSidebar({
  user,
}: {
  user: { name?: string | null; email?: string | null }
}) {
  const path = usePathname()
  const fallbackActive = path.startsWith("/meetings/")
    ? destinations[1][1]
    : path
  const workspace = ["/dashboard", "/account", "/settings"].includes(path)
  return (
    <>
      <Sidebar variant="inset" collapsible="icon" className="border-none">
        <SidebarHeader className="px-4 pt-5 pb-4">
          <a
            href="/dashboard"
            className="flex items-center gap-3 font-serif text-2xl font-semibold tracking-tight text-[#f5b749] group-data-[collapsible=icon]:justify-center"
          >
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
            <span className="truncate group-data-[collapsible=icon]:hidden">
              First Things
            </span>
          </a>
        </SidebarHeader>
        <SidebarContent className="px-2">
          <Suspense fallback={<SidebarNavGroups active={fallbackActive} />}>
            <SidebarNavWithSearchParams path={path} />
          </Suspense>
          {!workspace && (
            <SidebarMenu>
              {[
                ["History & usage", "/history"],
                ["Onboarding", "/onboarding"],
              ].map(([label, href]) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton
                    render={<a href={href} />}
                    isActive={path === href}
                  >
                    {label}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          )}
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border p-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <SidebarMenuButton
                      size="lg"
                      tooltip={user.name || user.email || "My account"}
                      aria-label="Account menu"
                      className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
                    />
                  }
                >
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-[#f5b749] text-xs font-semibold text-[#241914]">
                      {(user.name || "Me")
                        .split(" ")
                        .map((w) => w[0])
                        .join("")
                        .slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                    <span className="truncate font-medium">
                      {user.name || "My account"}
                    </span>
                    {user.email && (
                      <span className="truncate text-xs text-sidebar-foreground/70">
                        {user.email}
                      </span>
                    )}
                  </div>
                  <ChevronsUpDownIcon className="ml-auto size-4 group-data-[collapsible=icon]:hidden" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  className="min-w-56 rounded-lg"
                  side="right"
                  align="end"
                  sideOffset={4}
                >
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="p-0 font-normal">
                      <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                        <Avatar className="size-8 rounded-lg">
                          <AvatarFallback className="rounded-lg bg-[#f5b749] text-xs font-semibold text-[#241914]">
                            {(user.name || "Me")
                              .split(" ")
                              .map((w) => w[0])
                              .join("")
                              .slice(0, 2)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="grid flex-1 text-left text-sm leading-tight">
                          <span className="truncate font-medium">
                            {user.name || "My account"}
                          </span>
                          {user.email && (
                            <span className="truncate text-xs text-muted-foreground">
                              {user.email}
                            </span>
                          )}
                        </div>
                      </div>
                    </DropdownMenuLabel>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem render={<a href="/account" />}>
                      <UserIcon className="size-4" />
                      Profile &amp; Privacy
                    </DropdownMenuItem>
                    <DropdownMenuItem render={<a href="/history" />}>
                      <HistoryIcon className="size-4" />
                      History &amp; usage
                    </DropdownMenuItem>
                    <DropdownMenuItem render={<a href="/settings" />}>
                      <SettingsIcon className="size-4" />
                      Settings
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <form action={signOutAction}>
                    <DropdownMenuItem
                      nativeButton={true}
                      render={<button type="submit" className="w-full" />}
                    >
                      <LogOutIcon className="size-4" />
                      Sign out
                    </DropdownMenuItem>
                  </form>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      {!workspace && (
        <SidebarTrigger className="fixed top-1 left-1 z-20 bg-background md:hidden" />
      )}
    </>
  )
}
