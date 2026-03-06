"use client";

import React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChipProps {
  label: string;
  color?: string;
  removable?: boolean;
  onRemove?: () => void;
  size?: "sm" | "md";
  className?: string;
  icon?: React.ReactNode;
}

export const Chip: React.FC<ChipProps> = ({
  label,
  color,
  removable = false,
  onRemove,
  size = "sm",
  className,
  icon,
}) => (
  <span
    className={cn(
      "inline-flex items-center gap-1 rounded-full border font-medium",
      size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
      "bg-muted text-muted-foreground border-border",
      className,
    )}
    style={color ? { borderColor: color, color } : undefined}
  >
    {icon}
    {label}
    {removable && onRemove && (
      <button
        onClick={onRemove}
        className="ml-0.5 rounded-full p-0.5 hover:bg-accent transition-colors"
        aria-label={`Remove ${label}`}
      >
        <X className="h-3 w-3" />
      </button>
    )}
  </span>
);
