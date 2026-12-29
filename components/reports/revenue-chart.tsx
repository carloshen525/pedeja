"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency, formatCurrencyCompact } from "@/lib/format";

export interface RevenueChartPoint {
  label: string;
  revenue: number;
  orders: number;
}

interface RevenueChartProps {
  data: RevenueChartPoint[];
  colorVar?: "--chart-1" | "--chart-2";
  height?: number;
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

const TOOLTIP_LABEL_STYLE = {
  color: "hsl(var(--popover-foreground))",
  fontWeight: 600,
  marginBottom: "4px",
};

export function RevenueChart({
  data,
  colorVar = "--chart-1",
  height = 280,
}: RevenueChartProps) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 4, left: -10, bottom: 0 }}
          barCategoryGap="22%"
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
            minTickGap={22}
            tickMargin={10}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={78}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
            tickFormatter={(value) => formatCurrencyCompact(Number(value))}
          />
          <Tooltip
            cursor={{ fill: "hsl(var(--muted))", opacity: 0.55 }}
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            itemStyle={{ color: "hsl(var(--popover-foreground))" }}
            formatter={(value) => [
              formatCurrency(typeof value === "number" ? value : Number(value)),
              "Faturamento",
            ]}
          />
          <Bar
            dataKey="revenue"
            fill={`hsl(var(${colorVar}))`}
            radius={[8, 8, 3, 3]}
            maxBarSize={46}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
