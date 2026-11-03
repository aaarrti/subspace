import type { BillingCycle, WindowUnit } from "@/lib/types"

const millisecondsPerDay = 86_400_000
const monthsPerCycle = { monthly: 1, quarterly: 3, semiannual: 6, yearly: 12 }

export function toUtcDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`)
}

export function isDateOnly(value: string) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const date = toUtcDate(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function shiftDate(value: Date, amount: number, unit: WindowUnit) {
  if (unit === "day" || unit === "week") {
    const days = unit === "week" ? amount * 7 : amount
    return new Date(value.getTime() + days * millisecondsPerDay)
  }

  const months = unit === "year" ? amount * 12 : amount
  const shifted = new Date(value.getTime())
  shifted.setUTCMonth(value.getUTCMonth() + months + 1, 0)
  shifted.setUTCDate(Math.min(value.getUTCDate(), shifted.getUTCDate()))
  return shifted
}

export function addCycle(value: Date, cycle: BillingCycle) {
  return cycle === "weekly"
    ? shiftDate(value, 1, "week")
    : shiftDate(value, monthsPerCycle[cycle], "month")
}

export function firstOnOrAfter(start: Date, target: Date, cycle: BillingCycle) {
  if (start >= target) {
    return start
  }
  if (cycle === "weekly") {
    const weeks = Math.ceil((target.getTime() - start.getTime()) / (7 * millisecondsPerDay))
    return shiftDate(start, weeks, "week")
  }

  let occurrence = start
  const months = monthsPerCycle[cycle]
  // Visit every billing month twice so any February date has clamped in a common year.
  for (let step = 0; step < 24 && occurrence < target; step++) {
    occurrence = addCycle(occurrence, cycle)
  }
  const monthsToTarget =
    12 * (target.getUTCFullYear() - occurrence.getUTCFullYear()) +
    target.getUTCMonth() -
    occurrence.getUTCMonth()
  if (monthsToTarget >= months) {
    occurrence = shiftDate(occurrence, monthsToTarget - (monthsToTarget % months), "month")
  }
  return occurrence < target ? addCycle(occurrence, cycle) : occurrence
}

export function priceCents(value: string) {
  const [whole, fraction = ""] = value.split(".")
  return BigInt(whole + fraction.padEnd(2, "0"))
}

export function formatCents(cents: bigint) {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`
}
