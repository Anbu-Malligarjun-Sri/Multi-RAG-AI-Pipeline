"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { DEBATE_STRATEGIES } from "@/lib/constants";
import { estimateApiCalls } from "@/lib/formatters";
import type { DebateStrategy } from "@/types/api";

interface DebateConfigProps {
  strategy: DebateStrategy;
  rounds: number;
  modelCount: number;
  onStrategyChange: (s: DebateStrategy) => void;
  onRoundsChange: (r: number) => void;
}

export const DebateConfig: React.FC<DebateConfigProps> = ({
  strategy,
  rounds,
  modelCount,
  onStrategyChange,
  onRoundsChange,
}) => (
  <div className="space-y-4">
    <h4 className="text-sm font-semibold">Debate Configuration</h4>

    <div className="space-y-1.5">
      {DEBATE_STRATEGIES.map((s) => (
        <label
          key={s.value}
          className={cn(
            "flex flex-col gap-0.5 p-2 rounded-lg cursor-pointer border transition-colors",
            strategy === s.value
              ? "border-primary bg-primary/5"
              : "border-transparent hover:bg-muted/50",
          )}
        >
          <div className="flex items-center gap-2">
            <input
              type="radio"
              name="debate-strategy"
              checked={strategy === s.value}
              onChange={() => onStrategyChange(s.value)}
              className="h-3 w-3 text-primary focus:ring-primary"
            />
            <span className="text-xs font-medium">{s.label}</span>
          </div>
          <span className="text-[10px] text-muted-foreground ml-5">
            {s.description}
          </span>
        </label>
      ))}
    </div>

    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium">Debate Rounds</span>
        <span className="text-xs text-muted-foreground">
          {rounds === 0 ? "No debate" : `${rounds} round${rounds > 1 ? "s" : ""}`}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={3}
        step={1}
        value={rounds}
        onChange={(e) => onRoundsChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none bg-muted cursor-pointer accent-primary"
      />
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>0</span>
        <span>1</span>
        <span>2</span>
        <span>3</span>
      </div>
      <p className="text-[10px] text-muted-foreground">
        Est. {estimateApiCalls(modelCount, rounds)} API calls
      </p>
    </div>
  </div>
);
