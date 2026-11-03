import "server-only"

import { z } from "zod"
import type { DashboardArgs, DashboardResponse, Payment, Subscription } from "@/lib/types"
import { requireAccount } from "@/server/auth"
import {
  addCycle,
  firstOnOrAfter,
  formatCents,
  isDateOnly,
  priceCents,
  shiftDate,
  toUtcDate,
} from "@/server/subscription-values"
import {
  subscriptionOwnerFilter,
  subscriptionsCollection,
  toSubscription,
} from "@/server/subscriptions"

const windowValue = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(120))
const windowUnit = z.enum(["day", "week", "month", "year"])
const searchText = z.string().trim().min(1).optional().catch(undefined)
const dashboardSearch = z.object({
  referenceDate: z.string().refine(isDateOnly).optional().catch(undefined),
  spentWindowValue: windowValue.catch(30),
  spentWindowUnit: windowUnit.catch("day"),
  dueWindowValue: windowValue.catch(30),
  dueWindowUnit: windowUnit.catch("day"),
  usageWindowValue: windowValue.catch(12),
  usageWindowUnit: windowUnit.catch("month"),
  name: searchText,
  category: searchText,
  excludedFromAnalysis: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional()
    .catch(undefined),
})

function payment(subscription: Subscription, date: Date): Payment {
  return {
    subscriptionId: subscription.id,
    name: subscription.name,
    amount: subscription.price,
    date: date.toISOString().slice(0, 10),
    category: subscription.category,
  }
}

function calculateDashboard(subscriptions: Subscription[], args: DashboardArgs): DashboardResponse {
  const today = toUtcDate(args.referenceDate ?? new Date().toISOString().slice(0, 10))
  const spentStart = shiftDate(
    shiftDate(today, -args.spentWindowValue, args.spentWindowUnit),
    1,
    "day"
  )
  const dueEnd = shiftDate(today, args.dueWindowValue, args.dueWindowUnit)
  const usageEnd = shiftDate(today, args.usageWindowValue, args.usageWindowUnit)
  const lastDate = toUtcDate("9999-12-31")

  let spentCents = 0n
  let dueCents = 0n
  let nextPayment: Payment | null = null
  const upcomingPayments: Payment[] = []
  const usage = new Map<string, { cents: bigint; categories: Map<string, bigint> }>()
  let month = new Date(today.getTime())
  month.setUTCDate(1)
  while (month <= usageEnd && month <= lastDate) {
    usage.set(month.toISOString().slice(0, 7), { cents: 0n, categories: new Map() })
    month = shiftDate(month, 1, "month")
  }

  for (const item of subscriptions) {
    if (item.excludedFromAnalysis) {
      continue
    }
    const start = toUtcDate(item.startDate)
    const end = item.endDate ? toUtcDate(item.endDate) : lastDate
    const amount = priceCents(item.price)

    let occurrence = firstOnOrAfter(start, spentStart, item.billingCycle)
    while (occurrence <= today && occurrence <= end) {
      spentCents += amount
      occurrence = addCycle(occurrence, item.billingCycle)
    }

    occurrence = firstOnOrAfter(start, today, item.billingCycle)
    if (occurrence <= end) {
      const candidate = payment(item, occurrence)
      if (!nextPayment || candidate.date < nextPayment.date) {
        nextPayment = candidate
      }
    }

    while (occurrence <= dueEnd && occurrence <= end) {
      if (occurrence > today) {
        dueCents += amount
        if (occurrence <= usageEnd) {
          const entry = payment(item, occurrence)
          upcomingPayments.push(entry)
          const bucket = usage.get(entry.date.slice(0, 7))
          if (bucket) {
            const category = item.category || "Other"
            bucket.cents += amount
            bucket.categories.set(category, (bucket.categories.get(category) ?? 0n) + amount)
          }
        }
      }
      occurrence = addCycle(occurrence, item.billingCycle)
    }
  }

  const name = args.name?.toLowerCase()
  const category = args.category?.toLowerCase()
  return {
    subscriptions: subscriptions.filter(
      (item) =>
        (!name || item.name.toLowerCase().includes(name)) &&
        (!category || item.category?.toLowerCase() === category) &&
        (args.excludedFromAnalysis === undefined ||
          item.excludedFromAnalysis === args.excludedFromAnalysis)
    ),
    nextPayment,
    spentTotal: formatCents(spentCents),
    dueTotal: formatCents(dueCents),
    usageSeries: Array.from(usage, ([label, entry]) => ({
      label,
      total: formatCents(entry.cents),
      categoryTotals: Object.fromEntries(
        Array.from(entry.categories, ([key, cents]) => [key, formatCents(cents)])
      ),
    })),
    upcomingPayments: upcomingPayments.sort(
      (left, right) =>
        left.date.localeCompare(right.date) ||
        left.name.toLowerCase().localeCompare(right.name.toLowerCase())
    ),
  }
}

export async function getDashboard(
  searchParams: Readonly<Record<string, string | string[] | undefined>>
): Promise<{ args: DashboardArgs; data: DashboardResponse }> {
  const account = await requireAccount()
  const args = dashboardSearch.parse(searchParams)
  const documents = await subscriptionsCollection().find(subscriptionOwnerFilter(account)).toArray()
  return { args, data: calculateDashboard(documents.map(toSubscription), args) }
}
