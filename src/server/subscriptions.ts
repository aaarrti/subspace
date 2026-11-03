import "server-only"

import type { Filter } from "mongodb"
import { z } from "zod"
import type { Subscription, SubscriptionWrite } from "@/lib/types"
import { getDb } from "@/server/db"
import { formatCents, isDateOnly, priceCents } from "@/server/subscription-values"

type SubscriptionDocument = Omit<
  SubscriptionWrite,
  "endDate" | "category" | "excludedFromAnalysis"
> &
  Partial<Pick<SubscriptionWrite, "endDate" | "category" | "excludedFromAnalysis">> & {
    _id: string
    owner_uid: string
    owner_key?: string | null
  }

const dateOnly = z.string().refine(isDateOnly, "Use a valid YYYY-MM-DD date.")

export const subscriptionId = z.string().regex(/^[0-9a-f]{32}$/)

export const subscriptionWrite = z
  .strictObject({
    name: z.string().max(100).trim().min(1, "Add a name for this subscription."),
    price: z
      .string()
      .regex(/^\d{1,10}(?:\.\d{1,2})?$/, "Use up to 10 digits and 2 decimal places.")
      .transform(priceCents)
      .refine((value) => value > 0n, "Enter an amount greater than zero.")
      .transform(formatCents),
    startDate: dateOnly,
    endDate: dateOnly.nullable().default(null),
    billingCycle: z.enum(["weekly", "monthly", "quarterly", "semiannual", "yearly"]),
    category: z
      .string()
      .max(64)
      .nullable()
      .default(null)
      .transform((value) => value?.trim() || null),
    excludedFromAnalysis: z.boolean().default(false),
  })
  .refine(({ startDate, endDate }) => endDate === null || endDate >= startDate, {
    path: ["endDate"],
    message: "Use a date on or after the start date.",
  })

export function subscriptionsCollection() {
  return getDb().collection<SubscriptionDocument>("subscriptions")
}

export function subscriptionOwnerFilter(account: {
  username: string
  ownerKey: string | null
}): Filter<SubscriptionDocument> {
  return { owner_uid: account.username, owner_key: account.ownerKey }
}

export function toSubscription(document: SubscriptionDocument): Subscription {
  return {
    id: document._id,
    name: document.name,
    price: document.price,
    startDate: document.startDate,
    endDate: document.endDate ?? null,
    billingCycle: document.billingCycle,
    category: document.category ?? null,
    excludedFromAnalysis: document.excludedFromAnalysis ?? false,
  }
}
