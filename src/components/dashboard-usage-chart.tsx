"use client"

import { Activity } from "lucide-react"
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts"

import { formatAmount } from "@/components/dashboard-format"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import type { UsagePoint } from "@/lib/types"

type DashboardUsageChartProps = {
  series: UsagePoint[]
  windowLabel: string
}

export function DashboardUsageChart({ series, windowLabel }: DashboardUsageChartProps) {
  const chartCategories = Array.from(
    new Set(series.flatMap((point) => Object.keys(point.categoryTotals)))
  )
  if (!chartCategories.length) {
    chartCategories.push("Other")
  }
  const chartColors = [
    "var(--chart-1)",
    "var(--chart-2)",
    "var(--chart-3)",
    "var(--chart-4)",
    "var(--chart-5)",
  ]
  const chartConfig = Object.fromEntries(
    chartCategories.map((category, index) => [
      `tag${index}`,
      { label: category, color: chartColors[index % chartColors.length] },
    ])
  ) satisfies ChartConfig
  const chartData = series.map((point, pointIndex) => ({
    pointIndex,
    label: point.label,
    ...Object.fromEntries(
      chartCategories.map((category, index) => [
        `tag${index}`,
        Number(point.categoryTotals[category] ?? "0"),
      ])
    ),
  }))

  return (
    <Card className="rounded-xl border bg-card shadow-sm">
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="text-base">Usage by category</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">Upcoming payments over {windowLabel}</p>
        </div>
        <span className="grid size-9 place-items-center rounded-xl bg-accent text-secondary-foreground dark:bg-secondary dark:text-primary">
          <Activity size={17} aria-hidden="true" />
        </span>
      </CardHeader>
      <CardContent>
        {series.length ? (
          <ChartContainer config={chartConfig} className="h-[260px] w-full">
            <BarChart accessibilityLayer data={chartData} margin={{ left: 4, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickFormatter={(value: number) => value.toLocaleString()}
                width={46}
              />
              <Tooltip
                content={
                  <ChartTooltipContent
                    formatter={(value, name, item) => {
                      const pointIndex = Number(item.payload.pointIndex)
                      const tagIndex = Number(String(name).replace("tag", ""))
                      const category = chartCategories[tagIndex]
                      const exactValue = series[pointIndex]?.categoryTotals[category] ?? "0"
                      return (
                        <span className="font-mono font-medium tabular-nums">
                          {formatAmount(exactValue)}
                        </span>
                      )
                    }}
                  />
                }
              />
              {chartCategories.map((category, index) => (
                <Bar
                  key={category}
                  dataKey={`tag${index}`}
                  stackId="usage"
                  fill={`var(--color-tag${index})`}
                  radius={index === chartCategories.length - 1 ? [4, 4, 0, 0] : 0}
                />
              ))}
            </BarChart>
          </ChartContainer>
        ) : (
          <div className="grid h-[260px] place-items-center rounded-xl bg-muted/50 text-center dark:bg-muted">
            <div>
              <Activity
                className="mx-auto mb-3 size-7 text-muted-foreground/70"
                aria-hidden="true"
              />
              <p className="text-sm font-medium">Nothing scheduled in this window</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Upcoming payments will appear here.
              </p>
            </div>
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
          {chartCategories.map((category, index) => (
            <span key={category} className="flex items-center gap-2 text-xs text-muted-foreground">
              <span
                className="size-2 rounded-full"
                style={{
                  backgroundColor: chartColors[index % chartColors.length],
                }}
              />
              {category}
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
