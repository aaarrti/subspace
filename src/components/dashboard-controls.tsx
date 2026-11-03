"use client"

import {
  CalendarDays,
  Check,
  CirclePlus,
  CreditCard,
  Search,
  ShieldOff,
  SlidersHorizontal,
  Tag,
  Trash2,
} from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useReducer, useRef, useState, useTransition, type ReactNode } from "react"

import {
  createSubscription,
  deleteSubscription,
  setAnalysisExclusion,
  updateSubscription,
} from "@/app/actions/subscriptions"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { formatAmount, formatDate, windowUnits } from "@/components/dashboard-format"
import { SubscriptionFormDialog } from "@/components/subscription-form-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import type {
  ActionResult,
  DashboardArgs,
  Subscription,
  SubscriptionWrite,
  WindowUnit,
} from "@/lib/types"

type WindowControlProps = {
  label: string
  description: string
  value: number
  unit: WindowUnit
  onApply: (value: number, unit: WindowUnit) => void
}

type Filters = {
  name: string | null
  category: string | null
  exclusion: string | null
}

type Notice = {
  message: string
  error?: boolean
}

type DashboardState = {
  filters: Filters
  formOpen: boolean
  editing: Subscription | null
  deleting: Subscription | null
  notice: Notice | null
}

type DashboardAction =
  | { type: "set-filters"; filters: Filters }
  | { type: "open-form"; editing: Subscription | null; clearNotice: boolean }
  | { type: "set-form-open"; open: boolean }
  | { type: "set-deleting"; subscription: Subscription | null }
  | { type: "set-notice"; notice: Notice | null }

function dashboardReducer(state: DashboardState, action: DashboardAction): DashboardState {
  switch (action.type) {
    case "set-filters":
      return { ...state, filters: action.filters }
    case "open-form":
      return {
        ...state,
        formOpen: true,
        editing: action.editing,
        notice: action.clearNotice ? null : state.notice,
      }
    case "set-form-open":
      return {
        ...state,
        formOpen: action.open,
        editing: action.open ? state.editing : null,
      }
    case "set-deleting":
      return { ...state, deleting: action.subscription }
    case "set-notice":
      return { ...state, notice: action.notice }
  }
}

function TimeWindowControl({ label, description, value, unit, onApply }: WindowControlProps) {
  const [draftValue, setDraftValue] = useState<string | null>(String(value))
  const [draftUnit, setDraftUnit] = useState<WindowUnit>(unit)
  const [error, setError] = useState<string | null>(null)

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = draftValue === null ? Number.NaN : Number(draftValue)
    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 120) {
      setError("Enter a whole number from 1 to 120.")
      return
    }
    setError(null)
    onApply(parsed, draftUnit)
  }

  return (
    <form onSubmit={apply} className="rounded-xl border bg-card p-4">
      <div className="mb-3">
        <h3 className="text-sm font-semibold">{label}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <Label className="sr-only" htmlFor={`${label}-window-value`}>
            {label} window length
          </Label>
          <Input
            id={`${label}-window-value`}
            className="h-9"
            type="number"
            min={1}
            max={120}
            step={1}
            inputMode="numeric"
            value={draftValue ?? ""}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${label}-window-error` : undefined}
            onChange={(event) => setDraftValue(event.target.value || null)}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <Label className="sr-only" htmlFor={`${label}-window-unit`}>
            {label} window unit
          </Label>
          <NativeSelect
            id={`${label}-window-unit`}
            className="w-full"
            value={draftUnit}
            onChange={(event) => setDraftUnit(event.target.value as WindowUnit)}
          >
            {windowUnits.map((item) => (
              <NativeSelectOption key={item.value} value={item.value}>
                {item.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit" variant="outline" size="sm" className="h-9">
          Apply
        </Button>
      </div>
      {error && (
        <p className="mt-2 text-xs text-destructive" role="alert" id={`${label}-window-error`}>
          {error}
        </p>
      )}
    </form>
  )
}

function formatCycle(value: Subscription["billingCycle"]) {
  return {
    weekly: "Weekly",
    monthly: "Monthly",
    quarterly: "Quarterly",
    semiannual: "Every 6 months",
    yearly: "Yearly",
  }[value]
}

type DashboardControlsProps = {
  args: DashboardArgs
  subscriptions: Subscription[]
  summary: ReactNode
  analytics: ReactNode
}

export function DashboardControls({
  args,
  subscriptions,
  summary,
  analytics,
}: DashboardControlsProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [actionPending, startAction] = useTransition()
  const [state, dispatch] = useReducer(dashboardReducer, {
    filters: {
      name: args.name ?? null,
      category: args.category ?? null,
      exclusion: args.excludedFromAnalysis?.toString() ?? null,
    },
    formOpen: false,
    editing: null,
    deleting: null,
    notice: null,
  })
  const { filters, formOpen, editing, deleting, notice } = state
  const { name: nameFilter, category: categoryFilter, exclusion: exclusionFilter } = filters
  const navigationTarget = useRef<string | null>(null)
  const filterTimer = useRef<number | undefined>(undefined)
  const hasAppliedFilters = Boolean(
    args.name || args.category || args.excludedFromAnalysis !== undefined
  )

  useEffect(() => {
    if (navigationTarget.current === window.location.href) {
      navigationTarget.current = null
    }
  }, [searchParams])

  useEffect(() => {
    function restoreFilters() {
      window.clearTimeout(filterTimer.current)
      navigationTarget.current = null
      const query = new URLSearchParams(window.location.search)
      const exclusion = query.get("excludedFromAnalysis")
      dispatch({
        type: "set-filters",
        filters: {
          name: query.get("name"),
          category: query.get("category"),
          exclusion: exclusion === "false" || exclusion === "true" ? exclusion : null,
        },
      })
    }

    window.addEventListener("popstate", restoreFilters)
    return () => {
      window.clearTimeout(filterTimer.current)
      window.removeEventListener("popstate", restoreFilters)
    }
  }, [])

  function replaceQuery(updates: Record<string, string | null>) {
    // Merge into the requested URL so a slow navigation cannot discard another control's update.
    const current = navigationTarget.current ?? window.location.href
    const next = new URL(current)
    for (const [key, value] of Object.entries(updates)) {
      if (value) {
        next.searchParams.set(key, value)
      } else {
        next.searchParams.delete(key)
      }
    }
    if (next.href !== current) {
      navigationTarget.current = next.href
      router.replace(`${next.pathname}${next.search}${next.hash}`, { scroll: false })
    }
  }

  function changeFilters(next: Filters) {
    dispatch({ type: "set-filters", filters: next })
    window.clearTimeout(filterTimer.current)
    filterTimer.current = window.setTimeout(() => {
      replaceQuery({
        name: next.name?.trim() || null,
        category: next.category?.trim() || null,
        excludedFromAnalysis: next.exclusion,
      })
    }, 500)
  }

  function applyWindow(prefix: "spent" | "due" | "usage", value: number, unit: WindowUnit) {
    replaceQuery({ [`${prefix}WindowValue`]: String(value), [`${prefix}WindowUnit`]: unit })
  }

  async function save(write: SubscriptionWrite): Promise<ActionResult> {
    const result = editing
      ? await updateSubscription(editing.id, write)
      : await createSubscription(write)
    if (result.ok) {
      dispatch({ type: "set-form-open", open: false })
      dispatch({
        type: "set-notice",
        notice: { message: editing ? "Subscription updated." : "Subscription added." },
      })
    }
    return result
  }

  function removeSubscription(subscription: Subscription) {
    startAction(async () => {
      try {
        const result = await deleteSubscription(subscription.id)
        dispatch({
          type: "set-notice",
          notice: result.ok
            ? { message: "Subscription deleted." }
            : { message: result.message, error: true },
        })
      } catch {
        dispatch({
          type: "set-notice",
          notice: { message: "Could not delete subscription.", error: true },
        })
      } finally {
        dispatch({ type: "set-deleting", subscription: null })
      }
    })
  }

  function toggleAnalysisExclusion(subscription: Subscription, excluded: boolean) {
    startAction(async () => {
      try {
        const result = await setAnalysisExclusion(subscription.id, excluded)
        dispatch({
          type: "set-notice",
          notice: result.ok
            ? { message: excluded ? "Excluded from analysis." : "Included in analysis." }
            : { message: result.message, error: true },
        })
      } catch {
        dispatch({
          type: "set-notice",
          notice: { message: "Could not update subscription.", error: true },
        })
      }
    })
  }

  return (
    <>
      {notice && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/70 px-4 py-3 text-sm dark:bg-card"
          role={notice.error ? "alert" : "status"}
        >
          <span>{notice.message}</span>
          <button
            className="text-muted-foreground hover:text-foreground"
            onClick={() => dispatch({ type: "set-notice", notice: null })}
          >
            Dismiss
          </button>
        </div>
      )}
      {summary}
      <section aria-labelledby="windows-title">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 id="windows-title" className="text-lg font-semibold tracking-tight">
              Your time windows
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Choose the periods used for each dashboard calculation.
            </p>
          </div>
          <label className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
            <CalendarDays size={14} aria-hidden="true" /> Reference date
            <Input
              type="date"
              className="h-9 w-36 bg-card dark:bg-card"
              key={args.referenceDate}
              defaultValue={args.referenceDate ?? ""}
              onChange={(event) => replaceQuery({ referenceDate: event.target.value })}
              aria-label="Dashboard reference date"
            />
          </label>
        </div>
        <div className="grid gap-x-3 gap-y-6 md:grid-cols-3">
          <TimeWindowControl
            key={`spent-${args.spentWindowValue}-${args.spentWindowUnit}`}
            label="Spent"
            description="Look back from the reference date."
            value={args.spentWindowValue}
            unit={args.spentWindowUnit}
            onApply={(value, unit) => applyWindow("spent", value, unit)}
          />
          <TimeWindowControl
            key={`due-${args.dueWindowValue}-${args.dueWindowUnit}`}
            label="Due"
            description="Look ahead from the reference date."
            value={args.dueWindowValue}
            unit={args.dueWindowUnit}
            onApply={(value, unit) => applyWindow("due", value, unit)}
          />
          <TimeWindowControl
            key={`usage-${args.usageWindowValue}-${args.usageWindowUnit}`}
            label="Usage"
            description="Group upcoming payments for the chart."
            value={args.usageWindowValue}
            unit={args.usageWindowUnit}
            onApply={(value, unit) => applyWindow("usage", value, unit)}
          />
        </div>
        <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground sm:hidden">
          <CalendarDays size={14} aria-hidden="true" /> Reference date
          <Input
            type="date"
            className="h-9 w-36 bg-card dark:bg-card"
            key={args.referenceDate}
            defaultValue={args.referenceDate ?? ""}
            onChange={(event) => replaceQuery({ referenceDate: event.target.value })}
            aria-label="Dashboard reference date"
          />
        </label>
      </section>

      {analytics}
      <section
        aria-labelledby="subscriptions-title"
        className="rounded-xl border bg-card p-5 shadow-sm sm:p-7"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground dark:text-muted-foreground">
              YOUR LIST
            </p>
            <h2 id="subscriptions-title" className="mt-1 text-xl font-semibold tracking-tight">
              Subscriptions{" "}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                {subscriptions.length}
              </span>
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Your recurring charges, all in one place.
            </p>
          </div>
          <Button
            onClick={() =>
              dispatch({
                type: "open-form",
                editing: null,
                clearNotice: true,
              })
            }
          >
            <CirclePlus aria-hidden="true" /> Add subscription
          </Button>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(180px,1fr)_minmax(150px,0.8fr)_minmax(190px,0.9fr)_auto]">
          <div className="relative">
            <Search
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Label className="sr-only" htmlFor="filter-name">
              Search by name
            </Label>
            <Input
              id="filter-name"
              className="h-10 pl-9"
              placeholder="Search subscriptions"
              value={nameFilter ?? ""}
              onChange={(event) => changeFilters({ ...filters, name: event.target.value || null })}
            />
          </div>
          <div className="relative">
            <Tag
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Label className="sr-only" htmlFor="filter-category">
              Filter by category
            </Label>
            <Input
              id="filter-category"
              className="h-10 pl-9"
              placeholder="Filter by category"
              value={categoryFilter ?? ""}
              onChange={(event) =>
                changeFilters({ ...filters, category: event.target.value || null })
              }
            />
          </div>
          <div className="relative">
            <SlidersHorizontal
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Label className="sr-only" htmlFor="filter-exclusion">
              Filter analysis status
            </Label>
            <NativeSelect
              id="filter-exclusion"
              className="w-full [&_select]:h-10 [&_select]:pl-9"
              value={exclusionFilter ?? ""}
              onChange={(event) =>
                changeFilters({ ...filters, exclusion: event.target.value || null })
              }
            >
              <NativeSelectOption value="">All subscriptions</NativeSelectOption>
              <NativeSelectOption value="false">Included in analysis</NativeSelectOption>
              <NativeSelectOption value="true">Excluded from analysis</NativeSelectOption>
            </NativeSelect>
          </div>
          <Button
            variant="ghost"
            onClick={() => changeFilters({ name: null, category: null, exclusion: null })}
            disabled={!nameFilter && !categoryFilter && !exclusionFilter}
          >
            Reset
          </Button>
        </div>

        <div className="mt-5">
          {subscriptions.length ? (
            <ul className="divide-y divide-black/5 dark:divide-white/6">
              {subscriptions.map((subscription) => (
                <li
                  key={subscription.id}
                  className="grid gap-3 py-4 first:pt-2 last:pb-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground dark:bg-muted dark:text-primary">
                      <CreditCard size={18} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="truncate text-sm font-semibold">{subscription.name}</h3>
                        {subscription.excludedFromAnalysis && (
                          <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                            <ShieldOff size={11} aria-hidden="true" /> Excluded
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatCycle(subscription.billingCycle)} · Started{" "}
                        {formatDate(subscription.startDate)}
                        {subscription.endDate ? ` · Ends ${formatDate(subscription.endDate)}` : ""}
                      </p>
                      {subscription.category && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground dark:bg-muted dark:text-muted-foreground">
                            {subscription.category}
                          </span>
                        </div>
                      )}
                    </div>
                    <p className="shrink-0 text-right text-base font-semibold tabular-nums sm:hidden">
                      {formatAmount(subscription.price)}
                      <span className="block text-[10px] font-normal text-muted-foreground">
                        /
                        {subscription.billingCycle === "monthly"
                          ? "mo"
                          : subscription.billingCycle === "yearly"
                            ? "yr"
                            : formatCycle(subscription.billingCycle).toLowerCase()}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pl-[52px] sm:justify-end sm:pl-0">
                    <p className="hidden text-right text-base font-semibold tabular-nums sm:block">
                      {formatAmount(subscription.price)}
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        /
                        {subscription.billingCycle === "monthly"
                          ? "mo"
                          : subscription.billingCycle === "yearly"
                            ? "yr"
                            : formatCycle(subscription.billingCycle).toLowerCase()}
                      </span>
                    </p>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          toggleAnalysisExclusion(subscription, !subscription.excludedFromAnalysis)
                        }
                        disabled={actionPending}
                        aria-label={`${subscription.excludedFromAnalysis ? "Include" : "Exclude"} ${subscription.name} from analysis`}
                      >
                        {subscription.excludedFromAnalysis ? (
                          <Check aria-hidden="true" />
                        ) : (
                          <ShieldOff aria-hidden="true" />
                        )}
                        <span className="hidden md:inline">
                          {subscription.excludedFromAnalysis ? "Include" : "Exclude"}
                        </span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          dispatch({
                            type: "open-form",
                            editing: subscription,
                            clearNotice: true,
                          })
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          dispatch({
                            type: "set-deleting",
                            subscription,
                          })
                        }
                        aria-label={`Delete ${subscription.name}`}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid min-h-52 place-items-center py-8 text-center">
              <div>
                <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-muted text-muted-foreground dark:bg-muted dark:text-primary">
                  <CreditCard size={20} aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-sm font-semibold">
                  {hasAppliedFilters
                    ? "No matching subscriptions"
                    : "Start with your first subscription"}
                </h3>
                <p className="mt-1 max-w-xs text-xs leading-5 text-muted-foreground">
                  {hasAppliedFilters
                    ? "Try another search or reset your filters."
                    : "Add a recurring payment to see your upcoming costs and spend overview."}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {formOpen && (
        <SubscriptionFormDialog
          open={formOpen}
          subscription={editing}
          onOpenChange={(open) => {
            dispatch({ type: "set-form-open", open })
          }}
          onSave={save}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this subscription?"
        description={
          deleting
            ? `“${deleting.name}” will be removed from your account and future dashboard calculations.`
            : "This subscription will be permanently removed."
        }
        confirmLabel="Delete subscription"
        isPending={actionPending}
        onOpenChange={(open) => {
          if (!open) {
            dispatch({ type: "set-deleting", subscription: null })
          }
        }}
        onConfirm={() => {
          if (deleting) {
            removeSubscription(deleting)
          }
        }}
      />
    </>
  )
}
