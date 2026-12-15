import Link from "next/link"

import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center bg-background px-6 dark:bg-background">
      <section className="max-w-sm text-center">
        <p className="text-sm font-medium text-muted-foreground dark:text-muted-foreground">
          404 · PAGE NOT FOUND
        </p>
        <h1 className="mt-3 text-3xl font-medium tracking-tight">This page wandered off.</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          The address may be outdated, or the page may have moved.
        </p>
        <Button className="mt-6" render={<Link href="/subscriptions" />}>
          Go to overview
        </Button>
      </section>
    </main>
  )
}
