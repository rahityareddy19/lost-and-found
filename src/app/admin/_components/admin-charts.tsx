"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AdminCharts as AdminChartData } from "@/types/admin";
import { ChartFigure } from "./chart-figure";
import { ChartTooltip } from "./chart-tooltip";

/**
 * Series colours chosen to keep >= 3:1 contrast against both the light
 * (#f6f7fb) and dark (#080a16) page backgrounds (WCAG 1.4.11). Colour is never
 * the only cue: series also differ by dash pattern and legend marker, and the
 * exact numbers are available in each figure's data table.
 */
const SERIES = {
  lost: "#e11d48",
  found: "#0891b2",
  location: "#8b5cf6",
  matched: "#db2777",
  recovered: "#059669",
} as const;

const DASHED = "6 4";
/** Axis text and grid inherit the wrapper's theme-aware text colour. */
const AXIS_TICK = { fontSize: 10, fill: "currentColor" };
const GRID_PROPS = { strokeDasharray: "3 3", stroke: "currentColor", strokeOpacity: 0.15 };
const LEGEND_STYLE = { fontSize: 11 };

function CategoryChart({
  data,
}: {
  data: AdminChartData["reportsByCategory"];
}): React.ReactElement {
  return (
    <ChartFigure
      title="Reports by Category"
      description="Lost reports are solid bars with square legend markers; found reports are outlined, dashed bars with diamond markers."
      rows={data}
      rowKey={(r) => r.category}
      columns={[
        { header: "Category", cell: (r) => r.category },
        { header: "Lost", cell: (r) => r.lost },
        { header: "Found", cell: (r) => r.found },
        { header: "Total", cell: (r) => r.total },
      ]}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} accessibilityLayer>
          <CartesianGrid {...GRID_PROPS} />
          <XAxis dataKey="category" tick={AXIS_TICK} />
          <YAxis tick={AXIS_TICK} allowDecimals={false} />
          <Tooltip content={<ChartTooltip />} />
          <Legend wrapperStyle={LEGEND_STYLE} />
          <Bar
            dataKey="lost"
            name="Lost"
            fill={SERIES.lost}
            legendType="square"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="found"
            name="Found"
            fill={SERIES.found}
            fillOpacity={0.35}
            stroke={SERIES.found}
            strokeWidth={2}
            strokeDasharray="4 2"
            legendType="diamond"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}

function LocationChart({
  data,
}: {
  data: AdminChartData["reportsByLocation"];
}): React.ReactElement {
  return (
    <ChartFigure
      title="Reports by Campus Location"
      description="Combined lost and found reports per campus location, busiest first."
      rows={data}
      rowKey={(r) => r.fullLocation}
      columns={[
        { header: "Location", cell: (r) => r.fullLocation },
        { header: "Reports", cell: (r) => r.count },
      ]}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} accessibilityLayer>
          <CartesianGrid {...GRID_PROPS} />
          <XAxis dataKey="location" tick={AXIS_TICK} />
          <YAxis tick={AXIS_TICK} allowDecimals={false} />
          <Tooltip content={<ChartTooltip />} />
          <Bar dataKey="count" name="Reports" fill={SERIES.location} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}

function TrendChart({ data }: { data: AdminChartData["recoveryTrends"] }): React.ReactElement {
  return (
    <ChartFigure
      title="Recovery Trends Over Time"
      description="Weekly AI matches (dashed line) versus completed recoveries (solid line, square legend marker), oldest week first."
      rows={data}
      rowKey={(r) => r.week}
      columns={[
        { header: "Week", cell: (r) => r.week },
        { header: "AI Matches", cell: (r) => r.matched },
        { header: "Recovered", cell: (r) => r.recovered },
      ]}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} accessibilityLayer>
          <CartesianGrid {...GRID_PROPS} />
          <XAxis dataKey="week" tick={AXIS_TICK} />
          <YAxis tick={AXIS_TICK} allowDecimals={false} />
          <Tooltip content={<ChartTooltip />} />
          <Legend wrapperStyle={LEGEND_STYLE} />
          <Line
            type="monotone"
            dataKey="matched"
            name="AI Matches"
            stroke={SERIES.matched}
            strokeWidth={2.5}
            strokeDasharray={DASHED}
            legendType="plainline"
            dot={{ r: 3 }}
          />
          <Line
            type="monotone"
            dataKey="recovered"
            name="Recovered"
            stroke={SERIES.recovered}
            strokeWidth={2.5}
            legendType="square"
            dot={{ r: 3.5, strokeWidth: 2 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFigure>
  );
}

/** Analytics row: three charts, each with a caption and an equivalent data table. */
export function AdminCharts({ charts }: { charts: AdminChartData }): React.ReactElement {
  return (
    <section aria-labelledby="admin-analytics-heading">
      <h2 id="admin-analytics-heading" className="sr-only">
        Analytics
      </h2>
      <div className="grid gap-5 lg:grid-cols-3">
        <CategoryChart data={charts.reportsByCategory} />
        <LocationChart data={charts.reportsByLocation} />
        <TrendChart data={charts.recoveryTrends} />
      </div>
    </section>
  );
}
