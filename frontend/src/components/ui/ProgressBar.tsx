import React from "react";
import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value?: number;
  indeterminate?: boolean;
  color?: string;
  className?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value = 0,
  indeterminate = false,
  color,
  className,
}) => (
  <div
    className={cn(
      "relative h-1.5 w-full overflow-hidden rounded-full bg-muted",
      className,
    )}
  >
    {indeterminate ? (
      <div
        className="absolute inset-0 h-full w-1/3 rounded-full animate-progress-indeterminate"
        style={{ background: color ?? "hsl(var(--primary))" }}
      />
    ) : (
      <div
        className="h-full rounded-full transition-all duration-500 ease-out"
        style={{
          width: `${Math.min(Math.max(value, 0), 100)}%`,
          background: color ?? "hsl(var(--primary))",
        }}
      />
    )}
  </div>
);
