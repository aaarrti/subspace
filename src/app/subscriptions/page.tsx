import { AppShell } from "@/components/app-shell"
import DashboardPage from "@/components/dashboard-page"
import { requireViewer } from "@/server/auth"
import { getDashboard } from "@/server/dashboard"

export default async function SubscriptionsPage({ searchParams }: PageProps<"/subscriptions">) {
  const viewer = await requireViewer()
  const { args, data } = await getDashboard(await searchParams)

  return (
    <AppShell username={viewer.username}>
      <DashboardPage username={viewer.username} args={args} data={data} />
    </AppShell>
  )
}
