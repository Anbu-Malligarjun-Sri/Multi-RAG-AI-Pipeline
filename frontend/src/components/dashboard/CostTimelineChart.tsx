"use client";

import React, { useState } from "react";

interface CostTimelineChartProps {
  data: Array<{ timestamp: string; cost_usd: number; tokens: number }>;
}

export const CostTimelineChart: React.FC<CostTimelineChartProps> = ({ data }) => {
  const [hovered, setHovered] = useState<number | null>(null);

  if (data.length === 0) return null;

  const width = 800;
  const height = 200;
  const padding = { top: 20, right: 20, bottom: 30, left: 50 };

  const maxCost = Math.max(...data.map((d) => d.cost_usd), 0.01);
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const points = data.map((d, i) => ({
    x: padding.left + (i / Math.max(data.length - 1, 1)) * chartW,
    y: padding.top + chartH - (d.cost_usd / maxCost) * chartH,
    ...d,
  }));

  const pathD = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");
  const areaD = `${pathD} L ${points[points.length - 1].x} ${padding.top + chartH} L ${points[0].x} ${padding.top + chartH} Z`;

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      <h4 className="text-sm font-semibold">Cost Over Time</h4>
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto"
          onMouseLeave={() => setHovered(null)}
        >
          <defs>
            <linearGradient id="costGrad" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="hsl(var(--primary))"
                stopOpacity="0.3"
              />
              <stop
                offset="100%"
                stopColor="hsl(var(--primary))"
                stopOpacity="0"
              />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
            const y = padding.top + chartH - pct * chartH;
            return (
              <g key={pct}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={padding.left + chartW}
                  y2={y}
                  stroke="hsl(var(--border))"
                  strokeWidth="0.5"
                />
                <text
                  x={padding.left - 4}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-muted-foreground text-[9px]"
                >
                  ${(maxCost * pct).toFixed(2)}
                </text>
              </g>
            );
          })}

          <path d={areaD} fill="url(#costGrad)" />

          <path
            d={pathD}
            fill="none"
            stroke="hsl(var(--primary))"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {points.map((p, i) => (
            <g key={i} onMouseEnter={() => setHovered(i)}>
              <circle
                cx={p.x}
                cy={p.y}
                r={hovered === i ? 5 : 2.5}
                fill="hsl(var(--primary))"
                className="transition-all duration-150"
              />
              {hovered === i && (
                <g>
                  <rect
                    x={p.x - 40}
                    y={p.y - 32}
                    width={80}
                    height={24}
                    rx={4}
                    fill="hsl(var(--popover))"
                    stroke="hsl(var(--border))"
                  />
                  <text
                    x={p.x}
                    y={p.y - 16}
                    textAnchor="middle"
                    className="fill-foreground text-[10px] font-medium"
                  >
                    ${p.cost_usd.toFixed(4)}
                  </text>
                </g>
              )}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
};
