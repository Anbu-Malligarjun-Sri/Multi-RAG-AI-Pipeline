"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { estimateWords } from "@/lib/formatters";

interface GenerationParamsProps {
  temperature: number;
  maxTokens: number;
  maxCost: number;
  onTemperatureChange: (v: number) => void;
  onMaxTokensChange: (v: number) => void;
  onMaxCostChange: (v: number) => void;
}

export const GenerationParams: React.FC<GenerationParamsProps> = ({
  temperature,
  maxTokens,
  maxCost,
  onTemperatureChange,
  onMaxTokensChange,
  onMaxCostChange,
}) => (
  <div className="space-y-4">
    <h4 className="text-sm font-semibold">Generation Parameters</h4>

    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium">Temperature</span>
        <span
          className={cn(
            "text-xs font-mono font-medium",
            temperature <= 0.5
              ? "text-info"
              : temperature <= 1.2
                ? "text-foreground"
                : "text-warning",
          )}
        >
          {temperature.toFixed(1)}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={2}
        step={0.1}
        value={temperature}
        onChange={(e) => onTemperatureChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none bg-muted cursor-pointer accent-primary"
      />
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>Precise</span>
        <span>Creative</span>
      </div>
    </div>

    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium">Max Tokens</span>
        <span className="text-[10px] text-muted-foreground">
          ≈ {estimateWords(maxTokens).toLocaleString()} words
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onMaxTokensChange(Math.max(100, maxTokens - 500))}
          className="h-7 w-7 rounded-md border border-border text-xs hover:bg-muted transition-colors flex items-center justify-center"
        >
          −
        </button>
        <input
          type="number"
          min={100}
          max={32000}
          step={100}
          value={maxTokens}
          onChange={(e) => onMaxTokensChange(Number(e.target.value))}
          className="flex-1 h-7 text-center text-xs font-mono bg-background border border-border rounded-md outline-none focus:ring-1 focus:ring-ring"
        />
        <button
          onClick={() => onMaxTokensChange(Math.min(32000, maxTokens + 500))}
          className="h-7 w-7 rounded-md border border-border text-xs hover:bg-muted transition-colors flex items-center justify-center"
        >
          +
        </button>
      </div>
    </div>

    <div className="space-y-1.5">
      <span className="text-xs font-medium">Max Cost (USD)</span>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
          $
        </span>
        <input
          type="number"
          min={0.1}
          max={100}
          step={0.5}
          value={maxCost}
          onChange={(e) => onMaxCostChange(Number(e.target.value))}
          className="w-full h-8 pl-6 pr-3 text-xs font-mono bg-background border border-border rounded-md outline-none focus:ring-1 focus:ring-ring"
        />
      </div>
    </div>
  </div>
);
