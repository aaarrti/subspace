"use client"

import { AlertTriangle } from "lucide-react"
import { useState, useTransition } from "react"

import { deleteAccount } from "@/app/actions/account"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"

export function DeleteAccount() {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function confirm() {
    startTransition(async () => {
      const result = await deleteAccount()
      if (!result.ok) {
        setError(result.message)
        setConfirmOpen(false)
      }
    })
  }

  return (
    <div className="mt-6 border-t border-border pt-5 dark:border-border">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-destructive">
        <AlertTriangle size={15} aria-hidden="true" /> Delete account
      </h2>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        This permanently removes your account and all of its subscriptions.
      </p>
      {error && (
        <p className="mt-3 text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
      <Button
        className="mt-4"
        variant="destructive"
        disabled={isPending}
        onClick={() => {
          setError(null)
          setConfirmOpen(true)
        }}
      >
        Delete my account
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        title="Delete your account?"
        description="This removes your account and all of your subscriptions. This action can’t be undone."
        confirmLabel="Delete my account"
        isPending={isPending}
        onOpenChange={setConfirmOpen}
        onConfirm={confirm}
      />
    </div>
  )
}
