"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface CustomToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  className?: string;
  disabled?: boolean;
}

export const CustomToggle: React.FC<CustomToggleProps> = ({
  checked,
  onChange,
  label,
  description,
  className,
  disabled = false,
}) => (
  <label
    className={cn(
      "flex items-start gap-3 cursor-pointer",
      disabled && "opacity-50 cursor-not-allowed",
      className,
    )}
  >
    <button
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        checked ? "bg-primary" : "bg-muted",
      )}
    >
      <span
        className={cn(
          "pointer-events-none block h-4 w-4 rounded-full bg-primary-foreground shadow-sm transition-transform duration-200",
          checked ? "translate-x-[18px]" : "translate-x-[2px]",
          "mt-[2px]",
        )}
      />
    </button>
    {(label || description) && (
      <div className="flex flex-col">
        {label && <span className="text-sm font-medium">{label}</span>}
        {description && (
          <span className="text-xs text-muted-foreground">{description}</span>
        )}
      </div>
    )}
  </label>
);
