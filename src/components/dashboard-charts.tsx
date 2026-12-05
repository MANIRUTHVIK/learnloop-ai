"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export interface ScorePoint {
  label: string;
  score: number;
  title: string;
}

export function ScoreProgressChart({ data }: { data: ScorePoint[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center text-xs text-muted-foreground">
        Complete an assessment to see your score progression.
      </div>
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 16, left: 0, bottom: 10 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 12, fill: "#64748b" }}
          />
          <Tooltip
            formatter={(value) => [`${value}%`, "Score"]}
            contentStyle={{
              borderRadius: "8px",
              border: "1px solid #e2e8f0",
              fontSize: "12px",
            }}
          />
          <Line
            type="monotone"
            dataKey="score"
            stroke="#4338ca"
            strokeWidth={2.5}
            dot={{ r: 4, fill: "#4338ca" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
