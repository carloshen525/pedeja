"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatNumber } from "@/lib/format";

export interface AdminChartSeries {
  key: string;
  label: string;
  colorVar: string;
}

interface AdminBarChartProps {
  data: Array<Record<string, string | number>>;
  series: AdminChartSeries[];
  stacked?: boolean;
  height?: number;
  allowDecimals?: boolean;
}

const TOOLTIP_STYLE = {
  backgroundColor: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "0.85rem",
  boxShadow: "0 18px 40px -18px rgb(0 0 0 / 0.35)",
  fontSize: "12px",
  color: "hsl(var(--popover-foreground))",
  padding: "10px 12px",
};

export function AdminBarChart({
  data,
  series,
  stacked = false,
  height = 260,
  allowDecimals = true,
}: AdminBarChartProps) {
  const integerTicks = useMemo(() => {
    if (allowDecimals) return undefined;

    let max = 1;
    for (const row of data) {
      if (stacked) {
        const total = series.reduce(
          (sum, item) => sum + Number(row[item.key] ?? 0),
          0,
        );
        max = Math.max(max, total);
      } else {
        for (const item of series) {
          max = Math.max(max, Number(row[item.key] ?? 0));
        }
      }
    }

    const roundedMax = Math.max(1, Math.ceil(max));
    const step = roundedMax <= 5 ? 1 : Math.ceil(roundedMax / 4);
    const ticks: number[] = [0];
    for (let value = step; value <= roundedMax; value += step) {
      ticks.push(value);
    }
    if (ticks[ticks.length - 1] !== roundedMax) {
      ticks.push(roundedMax);
    }
    return ticks;
  }, [allowDecimals, data, series, stacked]);

  const yDomain = integerTicks
    ? ([0, integerTicks[integerTicks.length - 1]] as [number, number])
    : undefined;

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 4, left: -16, bottom: 0 }}
          barCategoryGap="24%"
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="hsl(var(--border))"
          />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
            interval="preserveStartEnd"
            minTickGap={18}
            tickMargin={10}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={42}
            allowDecimals={allowDecimals}
            domain={yDomain}
            ticks={integerTicks}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
            tickFormatter={(value) =>
              allowDecimals
                ? formatNumber(Number(value))
                : String(Math.round(Number(value)))
            }
          />
          <Tooltip
            cursor={{ fill: "hsl(var(--muted))", opacity: 0.55 }}
            contentStyle={TOOLTIP_STYLE}
            labelStyle={{
              color: "hsl(var(--popover-foreground))",
              fontWeight: 600,
              marginBottom: "4px",
            }}
            itemStyle={{ color: "hsl(var(--popover-foreground))" }}
            formatter={(value, name) => [formatNumber(Number(value)), String(name)]}
          />
          {series.map((item, index) => (
            <Bar
              key={item.key}
              dataKey={item.key}
              name={item.label}
              stackId={stacked ? "stack" : undefined}
              fill={`hsl(var(${item.colorVar}))`}
              radius={
                stacked && index < series.length - 1
                  ? [0, 0, 0, 0]
                  : [8, 8, 3, 3]
              }
              maxBarSize={series.length > 1 ? 28 : 44}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
