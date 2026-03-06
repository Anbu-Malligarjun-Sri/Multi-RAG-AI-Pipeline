import React from "react";
import { cn } from "@/lib/utils";

interface SkeletonShimmerProps {
  className?: string;
  width?: string;
  height?: string;
}

export const SkeletonShimmer: React.FC<SkeletonShimmerProps> = ({
  className,
  width,
  height,
}) => (
  <div
    className={cn("rounded-md animate-shimmer", className)}
    style={{
      width,
      height,
      backgroundImage:
        "linear-gradient(90deg, hsl(var(--muted)) 0%, hsl(var(--muted-foreground) / 0.08) 50%, hsl(var(--muted)) 100%)",
      backgroundSize: "200% 100%",
    }}
  />
);
