import { LogOut, Sparkles } from "lucide-react"
import Link from "next/link"

import { signOut } from "@/app/actions/account"
import { ThemeToggle } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"

type AppHeaderProps = {
  username: string
}

export function AppHeader({ username }: AppHeaderProps) {
  const initials = username.slice(0, 2).toUpperCase()

  return (
    <header className="border-b border-border bg-card dark:border-border dark:bg-background/95">
      <div className="flex h-[72px] items-center justify-between px-5 sm:px-8">
        <div className="flex items-center gap-3">
          <SidebarTrigger aria-label="Toggle navigation" />
          <Separator orientation="vertical" className="h-5" />
          <Link
            href="/subscriptions"
            className="flex items-center gap-3"
            aria-label="Subspace subscriptions"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Sparkles size={19} aria-hidden="true" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">subspace</span>
          </Link>
        </div>

        <ThemeToggle />

        <details className="group relative">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full p-1 pr-2 hover:bg-accent dark:hover:bg-accent">
            <span className="grid size-9 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground dark:bg-muted dark:text-muted-foreground">
              {initials}
            </span>
            <span className="hidden max-w-36 truncate text-left text-sm font-medium md:block">
              {username}
            </span>
            <span className="sr-only">Account menu</span>
          </summary>
          <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-border bg-popover p-2 shadow-md">
            <div className="border-b border-border px-3 py-2.5 dark:border-border">
              <p className="truncate text-sm font-semibold">{username}</p>
            </div>
            <Link
              href="/account"
              className="mt-1 block rounded-lg px-3 py-2 text-sm hover:bg-muted"
            >
              Account settings
            </Link>
            <form action={signOut}>
              <Button variant="ghost" type="submit" className="mt-1 w-full justify-start px-3">
                <LogOut aria-hidden="true" />
                Sign out
              </Button>
            </form>
          </div>
        </details>
      </div>
    </header>
  )
}
