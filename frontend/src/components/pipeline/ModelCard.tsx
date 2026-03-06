"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { PROVIDER_COLORS } from "@/lib/constants";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SkeletonShimmer } from "@/components/ui/SkeletonShimmer";
import { Chip } from "@/components/ui/Chip";
import { formatCurrency, formatLatency, formatTokens } from "@/lib/formatters";
import type { ModelCardState } from "@/types/api";
import type { Provider } from "@/lib/constants";

interface ModelCardProps {
  card: ModelCardState;
}

export const ModelCard: React.FC<ModelCardProps> = ({ card }) => {
  const providerColor =
    PROVIDER_COLORS[card.provider as Provider]?.hex ?? "hsl(var(--primary))";

  return (
    <div
      className={cn(
        "rounded-xl border bg-card p-4 transition-all duration-300",
        card.status === "running" && "border-primary/30 shadow-md",
        card.status === "complete" && "border-border",
        card.status === "error" && "border-destructive/30 bg-destructive/5",
        card.status === "pending" && "border-border opacity-60",
      )}
      style={
        card.status === "running"
          ? { boxShadow: `0 0 20px ${providerColor}15` }
          : undefined
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div
            className="h-3 w-3 rounded-full"
            style={{ backgroundColor: providerColor }}
          />
          <span className="text-sm font-semibold">{card.displayName}</span>
        </div>
        <span
          className={cn(
            "px-2 py-0.5 rounded-full text-[10px] font-medium",
            card.status === "pending" && "bg-muted text-muted-foreground",
            card.status === "running" && "bg-primary/10 text-primary",
            card.status === "complete" && "bg-success/10 text-success",
            card.status === "error" && "bg-destructive/10 text-destructive",
          )}
        >
          {card.status === "pending" && "Waiting"}
          {card.status === "running" && "Querying..."}
          {card.status === "complete" && "✓ Done"}
          {card.status === "error" && "Failed"}
        </span>
      </div>

      {/* Body */}
      {card.status === "pending" && (
        <div className="space-y-2">
          <SkeletonShimmer className="h-3 w-full" />
          <SkeletonShimmer className="h-3 w-3/4" />
        </div>
      )}

      {card.status === "running" && (
        <div className="space-y-3">
          <ProgressBar indeterminate color={providerColor} />
          <div className="space-y-2">
            <SkeletonShimmer className="h-3 w-full" />
            <SkeletonShimmer className="h-3 w-2/3" />
          </div>
        </div>
      )}

      {card.status === "complete" && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {card.answerPreview}
          </p>
          <div className="flex items-center justify-between">
            <ProgressRing
              value={(card.confidence ?? 0) * 100}
              size={32}
              strokeWidth={2.5}
              color={providerColor}
            />
            <div className="flex gap-1.5">
              <Chip label={formatTokens(card.tokens ?? 0)} size="sm" />
              <Chip label={formatCurrency(card.costUsd ?? 0)} size="sm" />
              <Chip label={formatLatency(card.latencyMs ?? 0)} size="sm" />
            </div>
          </div>
        </div>
      )}

      {card.status === "error" && (
        <p className="text-xs text-destructive">
          {card.error ?? "An error occurred"}
        </p>
      )}
    </div>
  );
};
