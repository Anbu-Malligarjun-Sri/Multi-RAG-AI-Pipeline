"use client";

import React from "react";
import { MessageSquare, Code2, FileText, Image, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TaskType } from "@/types/api";

interface TaskTypeSelectorProps {
  value: TaskType;
  onChange: (value: TaskType) => void;
  disabled?: boolean;
}

const icons: Record<TaskType, React.ElementType> = {
  explanation: MessageSquare,
  code: Code2,
  summarization: FileText,
  image: Image,
  multi: Layers,
};

const labels: Record<TaskType, string> = {
  explanation: "Explanation",
  code: "Code",
  summarization: "Summary",
  image: "Image",
  multi: "Multi-Modal",
};

export const TaskTypeSelector: React.FC<TaskTypeSelectorProps> = ({
  value,
  onChange,
  disabled,
}) => (
  <div className="flex flex-wrap gap-2">
    {(Object.keys(labels) as TaskType[]).map((type) => {
      const Icon = icons[type];
      const active = value === type;
      return (
        <button
          key={type}
          onClick={() => onChange(type)}
          disabled={disabled}
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-200",
            active
              ? "bg-gradient-to-r from-brand-blue via-brand-purple to-brand-pink text-white shadow-md scale-[1.02]"
              : "bg-muted text-muted-foreground border border-border hover:border-primary/30 hover:text-foreground hover:scale-[1.01]",
            disabled && "opacity-50 cursor-not-allowed",
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          {labels[type]}
        </button>
      );
    })}
  </div>
);
