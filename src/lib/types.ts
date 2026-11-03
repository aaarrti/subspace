export type BillingCycle = "weekly" | "monthly" | "quarterly" | "semiannual" | "yearly"
export type WindowUnit = "day" | "week" | "month" | "year"

export type UserProfile = {
  username: string
  createdAt: string
  updatedAt: string
}

export type Subscription = {
  id: string
  name: string
  price: string
  startDate: string
  endDate: string | null
  billingCycle: BillingCycle
  category: string | null
  excludedFromAnalysis: boolean
}

export type SubscriptionWrite = Omit<Subscription, "id">
export type Payment = {
  subscriptionId: string
  name: string
  amount: string
  date: string
  category: string | null
}
export type UsagePoint = {
  label: string
  total: string
  categoryTotals: Record<string, string>
}
export type DashboardResponse = {
  subscriptions: Subscription[]
  nextPayment: Payment | null
  spentTotal: string
  dueTotal: string
  usageSeries: UsagePoint[]
  upcomingPayments: Payment[]
}
export type DashboardArgs = {
  referenceDate?: string
  spentWindowValue: number
  spentWindowUnit: WindowUnit
  dueWindowValue: number
  dueWindowUnit: WindowUnit
  usageWindowValue: number
  usageWindowUnit: WindowUnit
  name?: string
  category?: string
  excludedFromAnalysis?: boolean
}

export type ActionResult =
  { ok: true } | { ok: false; message: string; fieldErrors?: Record<string, string> }
