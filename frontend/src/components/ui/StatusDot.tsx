import React from "react";
import { cn } from "@/lib/utils";

interface StatusDotProps {
  status: "online" | "offline" | "warning" | "checking";
  className?: string;
  size?: "sm" | "md";
}

const statusColors: Record<StatusDotProps["status"], string> = {
  online: "bg-success",
  offline: "bg-destructive",
  warning: "bg-warning",
  checking: "bg-muted-foreground",
};

export const StatusDot: React.FC<StatusDotProps> = ({
  status,
  className,
  size = "sm",
}) => {
  const dotSize = size === "sm" ? "h-2 w-2" : "h-3 w-3";
  const ringSize = size === "sm" ? "h-2 w-2" : "h-3 w-3";

  return (
    <span className={cn("relative inline-flex", className)}>
      {status === "online" && (
        <span
          className={cn(
            "absolute inline-flex rounded-full opacity-75 animate-ping",
            ringSize,
            statusColors[status],
          )}
        />
      )}
      <span
        className={cn(
          "relative inline-flex rounded-full",
          dotSize,
          statusColors[status],
        )}
      />
    </span>
  );
};
