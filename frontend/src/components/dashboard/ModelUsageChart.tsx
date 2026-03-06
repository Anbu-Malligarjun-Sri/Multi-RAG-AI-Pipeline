"use client";

import React from "react";
import { PROVIDER_COLORS, AVAILABLE_MODELS, type Provider } from "@/lib/constants";

interface ModelUsageChartProps {
  data: Record<string, number>;
}

export const ModelUsageChart: React.FC<ModelUsageChartProps> = ({ data }) => {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...entries.map(([, v]) => v), 1);

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <h4 className="text-sm font-semibold">Model Usage Distribution</h4>
      <div className="space-y-3">
        {entries.map(([model, count]) => {
          const info = AVAILABLE_MODELS.find((m) => m.id === model);
          const provider = (info?.provider ?? model.split(":")[0]) as Provider;
          const color = PROVIDER_COLORS[provider]?.hex ?? "hsl(var(--primary))";
          const name = info?.displayName ?? model.split(":")[1] ?? model;
          const pct = (count / max) * 100;

          return (
            <div key={model} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">{name}</span>
                <span className="text-muted-foreground">{count}</span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${pct}%`, backgroundColor: color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
