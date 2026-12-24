import type { ReactNode } from "react"

import { AppHeader } from "@/components/app-header"
import { AppSidebar } from "@/components/app-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"

type AppShellProps = {
  username: string
  children: ReactNode
}

export function AppShell({ username, children }: AppShellProps) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="min-h-svh bg-background text-foreground dark:bg-background dark:text-foreground">
          <AppHeader username={username} />
          {children}
          <footer className="mx-auto w-full max-w-7xl px-5 pt-2 pb-8 text-xs text-muted-foreground sm:px-8">
            A calmer view of your finances.
          </footer>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
