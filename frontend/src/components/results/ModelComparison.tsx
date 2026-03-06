"use client";

import React, { useState } from "react";
import { Grid3X3, List, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  PROVIDER_COLORS,
  AVAILABLE_MODELS,
  type Provider,
} from "@/lib/constants";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Chip } from "@/components/ui/Chip";
import { CodeBlock } from "@/components/ui/CodeBlock";
import {
  formatCurrency,
  formatLatency,
  formatTokens,
} from "@/lib/formatters";
import type { ModelOutput } from "@/types/api";
import { motion } from "framer-motion";

interface ModelComparisonProps {
  perModel: Record<string, ModelOutput>;
}

export const ModelComparison: React.FC<ModelComparisonProps> = ({
  perModel,
}) => {
  const [view, setView] = useState<"grid" | "table">("grid");
  const entries = Object.entries(perModel);

  // Determine primary model (highest confidence)
  const primaryModel = entries.reduce(
    (best, [key, m]) =>
      m.confidence > (perModel[best]?.confidence ?? 0) ? key : best,
    entries[0]?.[0] ?? "",
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Per-Model Comparison</h3>
        <div className="flex gap-1 p-0.5 rounded-lg bg-muted">
          <button
            onClick={() => setView("grid")}
            className={cn(
              "p-1.5 rounded-md transition-colors",
              view === "grid" ? "bg-background shadow-sm" : "text-muted-foreground",
            )}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setView("table")}
            className={cn(
              "p-1.5 rounded-md transition-colors",
              view === "table"
                ? "bg-background shadow-sm"
                : "text-muted-foreground",
            )}
          >
            <List className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div
        className={cn(
          view === "grid"
            ? "grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4"
            : "space-y-3",
        )}
      >
        {entries.map(([key, output], i) => {
          const provider = (AVAILABLE_MODELS.find((m) => m.id === key)
            ?.provider ?? output.provider) as Provider;
          const isPrimary = key === primaryModel;

          return (
            <motion.div
              key={key}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={cn(
                "rounded-xl border bg-card overflow-hidden",
                isPrimary
                  ? "border-warning ring-1 ring-warning/20"
                  : "border-border",
              )}
            >
              {/* Color bar */}
              <div
                className="h-1"
                style={{ backgroundColor: PROVIDER_COLORS[provider]?.hex }}
              />

              <div className="p-4 space-y-3">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{output.model}</span>
                    <Chip
                      label={PROVIDER_COLORS[provider]?.label ?? provider}
                      size="sm"
                      color={PROVIDER_COLORS[provider]?.hex}
                    />
                  </div>
                  {isPrimary && (
                    <span className="flex items-center gap-1 text-xs text-warning font-medium">
                      <Star className="h-3 w-3 fill-warning" /> Primary
                    </span>
                  )}
                </div>

                {/* Confidence */}
                <div className="flex items-center gap-2">
                  <ProgressRing
                    value={output.confidence * 100}
                    size={36}
                    strokeWidth={3}
                    color={PROVIDER_COLORS[provider]?.hex}
                  />
                  <span className="text-xs text-muted-foreground">
                    {(output.confidence * 100).toFixed(0)}% confidence
                  </span>
                </div>

                {/* Answer */}
                <div className="max-h-48 overflow-y-auto text-xs">
                  <MarkdownRenderer content={output.answer} />
                </div>

                {/* Rationale */}
                <div className="space-y-1">
                  <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    Rationale
                  </span>
                  <ol className="list-decimal ml-4 space-y-0.5">
                    {output.rationale.map((r, j) => (
                      <li key={j} className="text-xs text-muted-foreground">
                        {r}
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Code */}
                {output.executable_code && (
                  <CodeBlock
                    code={output.executable_code}
                    language="python"
                  />
                )}

                {/* Provenance */}
                {output.provenance.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {output.provenance.map((p, j) => (
                      <Chip key={j} label={p} size="sm" />
                    ))}
                  </div>
                )}

                {/* Stats footer */}
                <div className="flex items-center gap-3 pt-2 border-t border-border text-xs text-muted-foreground">
                  <span>{formatTokens(output.tokens_used)} tokens</span>
                  <span>{formatCurrency(output.cost_usd)}</span>
                  <span>{formatLatency(output.latency_ms)}</span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
