import { ArrowLeft, CalendarClock, ShieldCheck, UserRound } from "lucide-react"
import Link from "next/link"
import { redirect } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { DeleteAccount } from "@/components/account-page-client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getAccountOwner } from "@/server/auth"

export default async function AccountPage() {
  const viewer = await getAccountOwner()
  if (!viewer) {
    redirect("/sign-in")
  }
  const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" })
  return (
    <AppShell username={viewer.username}>
      <main className="mx-auto max-w-5xl space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <Link
          href="/subscriptions"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={15} aria-hidden="true" /> Back to overview
        </Link>
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-muted-foreground dark:text-muted-foreground">
            SETTINGS
          </p>
          <h1 className="mt-1 text-3xl font-medium tracking-tight">Your account</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Your identity and financial data are private to your account.
          </p>
        </div>

        <div className="grid gap-x-5 gap-y-6 lg:grid-cols-[1.2fr_0.8fr] lg:gap-y-0">
          <Card className="rounded-xl border bg-card shadow-sm">
            <CardHeader>
              <CardTitle>Profile details</CardTitle>
              <CardDescription>The identity currently connected to Subspace.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-black/5 dark:divide-white/6">
                <div className="flex items-center gap-3 py-4 first:pt-1">
                  <span className="grid size-10 place-items-center rounded-xl bg-accent text-secondary-foreground dark:bg-secondary dark:text-primary">
                    <UserRound size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <dt className="text-xs text-muted-foreground">Username</dt>
                    <dd className="mt-1 text-sm font-medium">{viewer.username}</dd>
                  </div>
                </div>
                <div className="flex items-center gap-3 py-4 last:pb-1">
                  <span className="grid size-10 place-items-center rounded-xl bg-accent text-secondary-foreground dark:bg-secondary dark:text-primary">
                    <CalendarClock size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <dt className="text-xs text-muted-foreground">Account created</dt>
                    <dd className="mt-1 text-sm font-medium">
                      <time dateTime={viewer.createdAt}>
                        {date.format(new Date(viewer.createdAt))}
                      </time>
                    </dd>
                  </div>
                </div>
                {viewer.updatedAt !== viewer.createdAt && (
                  <div className="flex items-center gap-3 py-4 last:pb-1">
                    <span className="grid size-10 place-items-center rounded-xl bg-accent text-secondary-foreground dark:bg-secondary dark:text-primary">
                      <CalendarClock size={18} aria-hidden="true" />
                    </span>
                    <div>
                      <dt className="text-xs text-muted-foreground">Last updated</dt>
                      <dd className="mt-1 text-sm font-medium">
                        <time dateTime={viewer.updatedAt}>
                          {date.format(new Date(viewer.updatedAt))}
                        </time>
                      </dd>
                    </div>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>

          <Card className="rounded-xl border bg-card shadow-sm">
            <CardHeader>
              <span className="mb-1 grid size-10 place-items-center rounded-xl bg-accent text-secondary-foreground dark:bg-secondary dark:text-primary">
                <ShieldCheck size={18} aria-hidden="true" />
              </span>
              <CardTitle>Privacy by default</CardTitle>
              <CardDescription>
                Your account can only access its own profile and subscriptions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-6 text-muted-foreground">
                Every request is tied to your signed-in identity. Sign out when you finish on a
                shared device.
              </p>
              {viewer.deleting && (
                <p className="mt-4 text-sm text-destructive" role="status">
                  Account deletion is pending. You can confirm again to finish removing your data.
                </p>
              )}
              <DeleteAccount />
            </CardContent>
          </Card>
        </div>
      </main>
    </AppShell>
  )
}
