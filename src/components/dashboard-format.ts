import type { WindowUnit } from "@/lib/types"

export const windowUnits: { value: WindowUnit; label: string }[] = [
  { value: "day", label: "Days" },
  { value: "week", label: "Weeks" },
  { value: "month", label: "Months" },
  { value: "year", label: "Years" },
]

export function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number)
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${String(year).slice(-2)}`
}

export function formatAmount(value: string) {
  const [whole = "0", fraction = ""] = value.split(".")
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction.padEnd(2, "0")}`
}

export function windowTitle(value: number, unit: WindowUnit) {
  const label = windowUnits.find((item) => item.value === unit)?.label.toLowerCase() ?? unit
  return `${value} ${label.replace(/s$/, "")}${value === 1 ? "" : "s"}`
}
