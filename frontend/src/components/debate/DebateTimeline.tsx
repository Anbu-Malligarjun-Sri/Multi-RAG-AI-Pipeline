"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { PROVIDER_COLORS, AVAILABLE_MODELS, type Provider } from "@/lib/constants";
import type { DebateEntry } from "@/types/api";
import { motion } from "framer-motion";

interface DebateTimelineProps {
  entries: DebateEntry[];
}

function getProvider(modelStr: string): Provider {
  const m = AVAILABLE_MODELS.find(
    (a) =>
      a.id.includes(modelStr) ||
      a.displayName.toLowerCase().includes(modelStr.toLowerCase()) ||
      modelStr.includes(a.id.split(":")[1] ?? ""),
  );
  return m?.provider ?? "openai";
}

function getDisplayName(modelStr: string): string {
  const m = AVAILABLE_MODELS.find(
    (a) => a.id.includes(modelStr) || modelStr.includes(a.id.split(":")[1] ?? ""),
  );
  return m?.displayName ?? modelStr;
}

export const DebateTimeline: React.FC<DebateTimelineProps> = ({ entries }) => {
  if (entries.length === 0) return null;

  const rounds = entries.reduce<Record<number, DebateEntry[]>>((acc, e) => {
    (acc[e.round] ??= []).push(e);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">Debate Timeline</h3>

      <div className="relative pl-6">
        <div className="absolute left-2.5 top-0 bottom-0 w-0.5 bg-gradient-to-b from-brand-blue via-brand-purple to-success rounded-full" />

        {Object.entries(rounds).map(([round, roundEntries]) => (
          <div key={round} className="mb-6">
            <div className="text-xs font-semibold text-muted-foreground mb-3 -ml-6 pl-8">
              Round {round}
            </div>

            {roundEntries.map((entry, i) => {
              const provider = getProvider(entry.model);
              const color = PROVIDER_COLORS[provider]?.hex ?? "hsl(var(--primary))";

              return (
                <motion.div
                  key={`${round}-${i}`}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="relative mb-4 last:mb-0"
                >
                  <div
                    className="absolute -left-[14px] top-2 h-3 w-3 rounded-full border-2 border-background"
                    style={{ backgroundColor: color }}
                  />

                  <div className="ml-4 rounded-lg border border-border bg-card p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold">
                          {getDisplayName(entry.model)}
                        </span>
                        <div
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                      </div>
                      <span
                        className={cn(
                          "text-[10px] px-2 py-0.5 rounded-full font-medium",
                          entry.changed_answer
                            ? "bg-warning/10 text-warning"
                            : "bg-success/10 text-success",
                        )}
                      >
                        {entry.changed_answer
                          ? "⟳ Revised Answer"
                          : "✓ Maintained Position"}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                        Rebuttal Points
                      </span>
                      <ol className="list-decimal ml-4 space-y-0.5">
                        {entry.rebuttal_points.map((point, j) => (
                          <li key={j} className="text-xs text-muted-foreground">
                            {point}
                          </li>
                        ))}
                      </ol>
                    </div>

                    {entry.revised_answer && (
                      <div className="rounded-md bg-warning/5 border border-warning/20 p-2">
                        <span className="text-[10px] font-medium text-warning">
                          Revised Answer
                        </span>
                        <p className="text-xs text-muted-foreground mt-1">
                          {entry.revised_answer}
                        </p>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
