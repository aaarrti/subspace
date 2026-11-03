"use client"

import { Button } from "@/components/ui/button"

export default function AppError() {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <section className="max-w-md space-y-3 text-center" role="alert">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="text-sm text-muted-foreground">Reload the page to continue.</p>
        <Button onClick={() => window.location.reload()}>Reload page</Button>
      </section>
    </main>
  )
}
