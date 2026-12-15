import { AppShell } from "@/components/app-shell"
import { requireViewer } from "@/server/auth"

export default async function TransactionsPage() {
  const viewer = await requireViewer()

  return (
    <AppShell username={viewer.username}>
      <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground">FINANCE</p>
          <h1 className="mt-1 text-3xl font-medium tracking-tight">Transactions</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Transaction imports and spending insights will appear here.
          </p>
        </div>
      </main>
    </AppShell>
  )
}
