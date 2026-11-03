"use client"

import { useState, useTransition } from "react"
import type { ActionResult, BillingCycle, Subscription, SubscriptionWrite } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

type SubscriptionFormDialogProps = {
  open: boolean
  subscription: Subscription | null
  onOpenChange: (open: boolean) => void
  onSave: (write: SubscriptionWrite) => Promise<ActionResult>
}

type FormValues = {
  name: string | null
  price: string | null
  startDate: string | null
  endDate: string | null
  billingCycle: BillingCycle
  category: string | null
  excludedFromAnalysis: boolean
}

const emptyForm: FormValues = {
  name: null,
  price: null,
  startDate: null,
  endDate: null,
  billingCycle: "monthly",
  category: null,
  excludedFromAnalysis: false,
}

const cycles: { value: BillingCycle; label: string }[] = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "semiannual", label: "Every 6 months" },
  { value: "yearly", label: "Yearly" },
]

export function SubscriptionFormDialog({
  open,
  subscription,
  onOpenChange,
  onSave,
}: SubscriptionFormDialogProps) {
  const [isPending, startSave] = useTransition()
  const [form, setForm] = useState<FormValues>(() =>
    subscription
      ? {
          name: subscription.name,
          price: subscription.price,
          startDate: subscription.startDate,
          endDate: subscription.endDate,
          billingCycle: subscription.billingCycle,
          category: subscription.category,
          excludedFromAnalysis: subscription.excludedFromAnalysis,
        }
      : emptyForm
  )
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setFieldErrors({})
    const name = form.name?.trim() ?? ""
    const price = form.price?.trim() ?? ""
    if (!name) {
      setFieldErrors({ name: "Add a name for this subscription." })
      return
    }
    if (!/^\d+(?:\.\d+)?$/.test(price) || !/[1-9]/.test(price.replace(".", ""))) {
      setFieldErrors({ price: "Enter an amount greater than zero." })
      return
    }
    if (!form.startDate) {
      setFieldErrors({ startDate: "Choose a start date." })
      return
    }
    if (form.endDate && form.endDate < form.startDate) {
      setFieldErrors({ endDate: "Use a date on or after the start date." })
      return
    }

    const write = {
      name,
      price,
      startDate: form.startDate,
      endDate: form.endDate || null,
      billingCycle: form.billingCycle,
      category: form.category?.trim() || null,
      excludedFromAnalysis: form.excludedFromAnalysis,
    }
    startSave(async () => {
      try {
        const result = await onSave(write)
        if (!result.ok) {
          if (result.fieldErrors) {
            setFieldErrors(result.fieldErrors)
          }
          setFormError(result.message)
        }
      } catch {
        setFormError("Could not save this subscription.")
      }
    })
  }

  const update = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => {
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isPending) {
          onOpenChange(next)
        }
      }}
    >
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{subscription ? "Edit subscription" : "Add subscription"}</DialogTitle>
          <DialogDescription>
            Keep the amount and billing schedule up to date. You can change these details later.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={(event) => void submit(event)}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="subscription-name">Name</Label>
              <Input
                id="subscription-name"
                autoFocus
                maxLength={120}
                placeholder="e.g. Music streaming"
                value={form.name ?? ""}
                onChange={(event) => update("name", event.target.value || null)}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? "subscription-name-error" : undefined}
              />
              {fieldErrors.name && (
                <p id="subscription-name-error" className="text-xs text-destructive">
                  {fieldErrors.name}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="subscription-price">Amount</Label>
              <Input
                id="subscription-price"
                type="text"
                inputMode="decimal"
                placeholder="12.99"
                value={form.price ?? ""}
                onChange={(event) => update("price", event.target.value || null)}
                aria-invalid={Boolean(fieldErrors.price)}
                aria-describedby={
                  fieldErrors.price ? "subscription-price-error" : "subscription-price-hint"
                }
              />
              {fieldErrors.price && (
                <p id="subscription-price-error" className="text-xs text-destructive">
                  {fieldErrors.price}
                </p>
              )}
              <p id="subscription-price-hint" className="text-xs text-muted-foreground">
                In your account currency
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="subscription-cycle">Billing cycle</Label>
              <NativeSelect
                id="subscription-cycle"
                value={form.billingCycle}
                onChange={(event) => update("billingCycle", event.target.value as BillingCycle)}
                className="w-full"
              >
                {cycles.map((cycle) => (
                  <NativeSelectOption key={cycle.value} value={cycle.value}>
                    {cycle.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-2">
              <Label htmlFor="subscription-start">Start date</Label>
              <Input
                id="subscription-start"
                type="date"
                value={form.startDate ?? ""}
                aria-invalid={Boolean(fieldErrors.startDate)}
                aria-describedby={fieldErrors.startDate ? "subscription-start-error" : undefined}
                onChange={(event) => update("startDate", event.target.value || null)}
              />
              {fieldErrors.startDate && (
                <p id="subscription-start-error" className="text-xs text-destructive">
                  {fieldErrors.startDate}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="subscription-end">
                Cancellation date{" "}
                <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="subscription-end"
                type="date"
                value={form.endDate ?? ""}
                min={form.startDate ?? undefined}
                aria-invalid={Boolean(fieldErrors.endDate)}
                aria-describedby={fieldErrors.endDate ? "subscription-end-error" : undefined}
                onChange={(event) => update("endDate", event.target.value || null)}
              />
              {fieldErrors.endDate && (
                <p id="subscription-end-error" className="text-xs text-destructive">
                  {fieldErrors.endDate}
                </p>
              )}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="subscription-category">Category</Label>
              <Input
                id="subscription-category"
                placeholder="Entertainment"
                value={form.category ?? ""}
                onChange={(event) => update("category", event.target.value || null)}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3">
            <Checkbox
              checked={form.excludedFromAnalysis}
              onCheckedChange={(checked) => update("excludedFromAnalysis", checked === true)}
              aria-label="Exclude from dashboard analysis"
              className="mt-0.5"
            />
            <span>
              <span className="block text-sm font-medium">Exclude from analysis</span>
              <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                Keep this subscription in your list, but leave it out of dashboard totals and
                charts.
              </span>
            </span>
          </label>

          {formError && (
            <p className="text-sm text-destructive" role="alert">
              {formError}
            </p>
          )}
          <DialogFooter className="-mx-4 -mb-4 rounded-b-xl border-t px-4 py-3">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : subscription ? "Save changes" : "Add subscription"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
