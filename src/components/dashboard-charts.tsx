"use client";

import Link from "next/link";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from "recharts";
import { ClipboardCheck } from "lucide-react";

export interface ScorePoint {
  label: string;
  score: number;
  title: string;
}

export function ScoreProgressChart({ data }: { data: ScorePoint[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/40 px-4 text-center">
        <ClipboardCheck className="mb-2 h-7 w-7 text-subtle-text" />
        <p className="text-sm font-bold text-foreground">
          No completed quizzes yet
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Complete an assessment to track your mastery over time.
        </p>
        <Link
          href="/assessments"
          className="mt-3 text-sm font-bold text-primary hover:underline"
        >
          Go to Assessments →
        </Link>
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 24, right: 20, left: 0, bottom: 10 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
          />
          <Tooltip
            formatter={(value) => [`${value}%`, "Score"]}
            contentStyle={{
              borderRadius: "12px",
              border: "1px solid var(--border)",
              backgroundColor: "var(--card)",
              color: "var(--foreground)",
              fontSize: "13px",
            }}
          />
          <Line
            type="monotone"
            dataKey="score"
            stroke="var(--chart-1)"
            strokeWidth={3}
            dot={{ r: 5, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }}
          >
            <LabelList
              dataKey="score"
              position="top"
              formatter={(val) => `${val}%`}
              style={{
                fill: "var(--foreground)",
                fontSize: "12px",
                fontWeight: 700,
              }}
            />
          </Line>
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
