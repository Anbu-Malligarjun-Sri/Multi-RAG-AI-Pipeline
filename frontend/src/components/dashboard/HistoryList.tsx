"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Copy, Check } from "lucide-react";
import { StatusDot } from "@/components/ui/StatusDot";
import { Chip } from "@/components/ui/Chip";
import {
  formatCurrency,
  formatLatency,
  formatTokens,
  formatRelativeTime,
} from "@/lib/formatters";
import type { HistoryItem } from "@/types/api";
import { motion, AnimatePresence } from "framer-motion";

interface HistoryListProps {
  items: HistoryItem[];
}

const HistoryRow: React.FC<{ item: HistoryItem }> = ({ item }) => {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyId = async () => {
    await navigator.clipboard.writeText(item.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const statusMap: Record<string, "online" | "offline" | "warning"> = {
    completed: "online",
    failed: "offline",
    partial: "warning",
  };

  return (
    <div className="border border-border rounded-lg bg-card overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 p-3 hover:bg-muted/30 transition-colors text-left"
      >
        <StatusDot status={statusMap[item.status] ?? "warning"} />
        <span className="text-sm flex-1 truncate">{item.prompt}</span>
        <div className="hidden sm:flex items-center gap-2">
          <Chip label={item.task_type} size="sm" />
          <Chip label={`${item.models_used} models`} size="sm" />
        </div>
        <div className="hidden md:flex items-center gap-3 text-xs text-muted-foreground">
          <span>{formatTokens(item.total_tokens)}</span>
          <span>{formatCurrency(item.cost_usd)}</span>
          <span>{formatLatency(item.latency_ms)}</span>
        </div>
        <span className="text-[10px] text-muted-foreground whitespace-nowrap">
          {formatRelativeTime(item.created_at)}
        </span>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="p-4 pt-0 space-y-3 border-t border-border">
              <p className="text-sm leading-relaxed">{item.prompt}</p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div>
                  <span className="text-muted-foreground">Status:</span>{" "}
                  <span className="capitalize">{item.status}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Task:</span>{" "}
                  <span className="capitalize">{item.task_type}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Strategy:</span>{" "}
                  {item.debate_strategy.replace("_", " ")}
                </div>
                <div>
                  <span className="text-muted-foreground">Debate Rounds:</span>{" "}
                  {item.debate_rounds_executed}
                </div>
              </div>

              {item.final_answer_preview && (
                <div className="rounded-md bg-muted/50 p-3">
                  <p className="text-xs text-muted-foreground line-clamp-3">
                    {item.final_answer_preview}
                  </p>
                </div>
              )}

              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground font-mono">
                  {item.id}
                </span>
                <button
                  onClick={copyId}
                  className="p-1 rounded hover:bg-muted transition-colors"
                  aria-label="Copy ID"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-success" />
                  ) : (
                    <Copy className="h-3 w-3 text-muted-foreground" />
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const HistoryList: React.FC<HistoryListProps> = ({ items }) => (
  <div className="space-y-2">
    {items.map((item) => (
      <HistoryRow key={item.id} item={item} />
    ))}
  </div>
);
