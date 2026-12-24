"use client"

import { CalendarDays, ReceiptText } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import {
  Sidebar as SidebarRoot,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

const features = [
  { title: "Subscriptions", href: "/subscriptions", icon: CalendarDays },
  { title: "Transactions", href: "/transactions", icon: ReceiptText },
]

export function AppSidebar() {
  const pathname = usePathname()

  return (
    <SidebarRoot collapsible="icon" variant="inset">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Features</SidebarGroupLabel>
          <SidebarGroupContent>
            <nav aria-label="Feature navigation">
              <SidebarMenu>
                {features.map(({ title, href, icon: Icon }) => {
                  const isActive = pathname === href

                  return (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton
                        render={<Link href={href} aria-current={isActive ? "page" : undefined} />}
                        isActive={isActive}
                        tooltip={title}
                      >
                        <Icon aria-hidden="true" />
                        <span>{title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </SidebarRoot>
  )
}
