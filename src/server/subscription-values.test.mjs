import assert from "node:assert/strict"
import test from "node:test"
import {
  firstOnOrAfter,
  formatCents,
  isDateOnly,
  priceCents,
  toUtcDate,
} from "./subscription-values.ts"

test("date clamping survives a long recurrence and cents stay exact", () => {
  assert.equal(isDateOnly("2023-02-29"), false)
  const occurrence = firstOnOrAfter(toUtcDate("2000-01-31"), toUtcDate("2025-03-01"), "monthly")
  assert.equal(occurrence.toISOString().slice(0, 10), "2025-03-28")
  assert.equal(
    formatCents(priceCents("9999999999.99") * 9007199254740993n),
    "90071992547319858007452590.07"
  )
})
