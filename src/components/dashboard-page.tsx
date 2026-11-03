import { ArrowDownRight, ArrowUpRight, CalendarDays, Clock3, Sparkles } from "lucide-react"

import { DashboardControls } from "@/components/dashboard-controls"
import { DashboardUsageChart } from "@/components/dashboard-usage-chart"
import { formatAmount, formatDate, windowTitle } from "@/components/dashboard-format"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { DashboardArgs, DashboardResponse, Payment } from "@/lib/types"

type DashboardPageProps = {
  username: string
  args: DashboardArgs
  data: DashboardResponse
}

export default function DashboardPage({ username, args, data }: DashboardPageProps) {
  const next = data.nextPayment

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8">
      <section className="relative overflow-hidden rounded-xl border border-border bg-muted/50 px-6 py-3 text-foreground sm:px-9 sm:py-4">
        <div className="absolute -top-24 -right-16 size-72 rounded-full border border-border" />
        <div className="absolute right-14 -bottom-32 size-72 rounded-full border border-border" />
        <div className="relative z-10">
          <p className="mb-1 flex items-center gap-2 text-sm text-primary">
            <Sparkles size={15} aria-hidden="true" /> YOUR SUBSCRIPTION OVERVIEW
          </p>
          <h1 className="text-2xl font-medium tracking-tight sm:text-3xl">
            Welcome back, {username}.
          </h1>
        </div>
      </section>

      <DashboardControls
        args={args}
        subscriptions={data.subscriptions}
        summary={
          <section aria-label="Dashboard summary" className="grid gap-x-4 gap-y-6 md:grid-cols-3">
            <Card className="rounded-xl border bg-card shadow-sm">
              <CardHeader className="flex-row items-start justify-between pb-2">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Spent</p>
                  <CardTitle className="mt-1 text-xs font-normal text-muted-foreground">
                    Past {windowTitle(args.spentWindowValue, args.spentWindowUnit)}
                  </CardTitle>
                </div>
                <span className="grid size-10 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                  <ArrowDownRight size={18} aria-hidden="true" />
                </span>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-medium tracking-tight tabular-nums">
                  {formatAmount(data.spentTotal)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Across active subscriptions</p>
              </CardContent>
            </Card>

            <Card className="rounded-xl border bg-card shadow-sm">
              <CardHeader className="flex-row items-start justify-between pb-2">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Coming up</p>
                  <CardTitle className="mt-1 text-xs font-normal text-muted-foreground">
                    Next {windowTitle(args.dueWindowValue, args.dueWindowUnit)}
                  </CardTitle>
                </div>
                <span className="grid size-10 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                  <ArrowUpRight size={18} aria-hidden="true" />
                </span>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-medium tracking-tight tabular-nums">
                  {formatAmount(data.dueTotal)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Scheduled future payments</p>
              </CardContent>
            </Card>

            <Card className="rounded-xl border bg-card shadow-sm">
              <CardHeader className="flex-row items-start justify-between pb-2">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Next payment</p>
                  <CardTitle className="mt-1 text-xs font-normal text-muted-foreground">
                    Your next scheduled charge
                  </CardTitle>
                </div>
                <span className="grid size-10 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                  <CalendarDays size={18} aria-hidden="true" />
                </span>
              </CardHeader>
              <CardContent>
                {next ? (
                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-lg font-semibold">{next.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatDate(next.date)}</p>
                    </div>
                    <p className="shrink-0 text-2xl font-medium tabular-nums">
                      {formatAmount(next.amount)}
                    </p>
                  </div>
                ) : (
                  <p className="pt-1 text-sm text-muted-foreground">No upcoming payment found.</p>
                )}
              </CardContent>
            </Card>
          </section>
        }
        analytics={
          <section className="grid gap-x-4 gap-y-6 lg:grid-cols-[1.55fr_1fr]">
            <DashboardUsageChart
              series={data.usageSeries}
              windowLabel={windowTitle(args.usageWindowValue, args.usageWindowUnit)}
            />
            <Card className="rounded-xl border bg-card shadow-sm">
              <CardHeader className="flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base">Upcoming payments</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Next {windowTitle(args.usageWindowValue, args.usageWindowUnit)}
                  </p>
                </div>
                <Clock3 className="mt-1 size-4 text-muted-foreground" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                {data.upcomingPayments.length ? (
                  <ul className="max-h-[274px] divide-y divide-black/5 overflow-y-auto pr-1 dark:divide-white/6">
                    {data.upcomingPayments.map((payment, index) => (
                      <PaymentRow
                        key={`${payment.subscriptionId}-${payment.date}-${index}`}
                        payment={payment}
                      />
                    ))}
                  </ul>
                ) : (
                  <div className="grid h-[260px] place-items-center text-center">
                    <div>
                      <CalendarDays
                        className="mx-auto mb-3 size-7 text-muted-foreground/70"
                        aria-hidden="true"
                      />
                      <p className="text-sm font-medium">You’re all caught up</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        No payments fall in this window.
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        }
      />
    </main>
  )
}

type PaymentRowProps = {
  payment: Payment
}

function PaymentRow({ payment }: PaymentRowProps) {
  return (
    <li className="flex items-center justify-between gap-3 py-3 first:pt-1">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground dark:bg-muted dark:text-primary">
          <CalendarDays size={16} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{payment.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(payment.date)}</p>
        </div>
      </div>
      <p className="shrink-0 text-sm font-semibold tabular-nums">{formatAmount(payment.amount)}</p>
    </li>
  )
}
