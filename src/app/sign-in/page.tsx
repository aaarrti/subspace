import { Check, Sparkles } from "lucide-react"
import { redirect } from "next/navigation"

import { SignInForm } from "@/components/sign-in-page"
import { getAccountOwner } from "@/server/auth"

export default async function SignInRoute() {
  const account = await getAccountOwner()
  if (account) {
    redirect(account.deleting ? "/account" : "/subscriptions")
  }

  return (
    <main className="grid min-h-svh place-items-center overflow-hidden bg-background px-5 py-12 text-foreground dark:bg-background dark:text-foreground">
      <div className="grid w-full max-w-5xl items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="relative hidden min-h-[500px] flex-col justify-between overflow-hidden rounded-xl border border-border bg-muted/50 p-10 text-foreground lg:flex">
          <div className="absolute -top-20 -right-20 size-80 rounded-full border border-border" />
          <div className="absolute top-8 -right-2 size-56 rounded-full border border-border" />
          <div className="relative z-10 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Sparkles size={20} aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight">subspace</span>
          </div>
          <div className="relative z-10 max-w-md">
            <p className="mb-4 text-sm font-medium tracking-wide text-primary">
              YOUR MONEY, IN RHYTHM
            </p>
            <h1 className="text-4xl leading-[1.12] font-medium tracking-tight xl:text-5xl">
              Make room for the things that matter.
            </h1>
            <p className="mt-5 max-w-sm text-[15px] leading-7 text-muted-foreground">
              See every recurring commitment in one clear place, and stay a step ahead of what’s
              due.
            </p>
          </div>
          <div className="relative z-10 flex gap-7 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <Check size={14} className="text-primary" /> A simple overview
            </span>
            <span className="flex items-center gap-2">
              <Check size={14} className="text-primary" /> Your data stays yours
            </span>
          </div>
        </section>

        <section className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-xl bg-muted text-primary dark:bg-primary dark:text-primary-foreground">
              <Sparkles size={20} aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight">subspace</span>
          </div>
          <SignInForm />
          <p className="mt-6 text-center text-xs text-muted-foreground">
            By continuing, you agree to use Subspace for your personal subscription tracking.
          </p>
        </section>
      </div>
    </main>
  )
}
