"use client";

import React from "react";

interface TaskDistributionChartProps {
  data: Record<string, number>;
}

const TASK_COLORS: Record<string, string> = {
  explanation: "hsl(142 71% 45%)",
  code: "hsl(258 90% 66%)",
  summarization: "hsl(38 92% 50%)",
  image: "hsl(330 81% 60%)",
  multi: "hsl(217 91% 60%)",
};

export const TaskDistributionChart: React.FC<TaskDistributionChartProps> = ({
  data,
}) => {
  const entries = Object.entries(data);
  const total = entries.reduce((s, [, v]) => s + v, 0) || 1;

  const size = 160;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 60;
  const strokeWidth = 24;

  let cumAngle = -90;

  const segments = entries.map(([type, count]) => {
    const pct = count / total;
    const angle = pct * 360;
    const startAngle = cumAngle;
    cumAngle += angle;

    const startRad = (startAngle * Math.PI) / 180;
    const endRad = ((startAngle + angle) * Math.PI) / 180;

    const x1 = cx + radius * Math.cos(startRad);
    const y1 = cy + radius * Math.sin(startRad);
    const x2 = cx + radius * Math.cos(endRad);
    const y2 = cy + radius * Math.sin(endRad);

    const largeArc = angle > 180 ? 1 : 0;

    const d = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`;

    return {
      type,
      count,
      pct,
      d,
      color: TASK_COLORS[type] ?? "hsl(var(--muted))",
    };
  });

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <h4 className="text-sm font-semibold">Task Type Distribution</h4>

      <div className="flex items-center justify-center">
        <svg width={size} height={size}>
          {segments.map((seg) => (
            <path
              key={seg.type}
              d={seg.d}
              fill="none"
              stroke={seg.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              className="transition-all duration-700"
            />
          ))}
          <text
            x={cx}
            y={cy - 6}
            textAnchor="middle"
            className="fill-foreground text-lg font-bold"
          >
            {total}
          </text>
          <text
            x={cx}
            y={cy + 10}
            textAnchor="middle"
            className="fill-muted-foreground text-[10px]"
          >
            total
          </text>
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {segments.map((seg) => (
          <div key={seg.type} className="flex items-center gap-2">
            <div
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: seg.color }}
            />
            <span className="text-xs capitalize">{seg.type}</span>
            <span className="text-xs text-muted-foreground ml-auto">
              {seg.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
