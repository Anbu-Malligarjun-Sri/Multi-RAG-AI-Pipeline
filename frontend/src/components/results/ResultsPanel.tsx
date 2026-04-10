"use client";

import React, { useState } from "react";
import {
  Check,
  X,
  AlertTriangle,
  Copy,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/ui/MarkdownRenderer";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { MetricsStrip } from "./MetricsStrip";
import { ProvenanceChain } from "./ProvenanceChain";
import type { MultiRAGResponse } from "@/types/api";
import { motion } from "framer-motion";
import { buildCopyText, getResponseCode } from "@/lib/export";

interface ResultsPanelProps {
  response: MultiRAGResponse;
}

export const ResultsPanel: React.FC<ResultsPanelProps> = ({ response }) => {
  const [showReasoning, setShowReasoning] = useState(false);
  const [copied, setCopied] = useState(false);
  const responseCode = getResponseCode(response);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(buildCopyText(response));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const statusConfig = {
    completed: {
      icon: Check,
      label: "Pipeline Complete",
      borderColor: "border-l-success",
      bg: "bg-success/5",
    },
    failed: {
      icon: X,
      label: "Pipeline Failed",
      borderColor: "border-l-destructive",
      bg: "bg-destructive/5",
    },
    partial: {
      icon: AlertTriangle,
      label: "Partial Results",
      borderColor: "border-l-warning",
      bg: "bg-warning/5",
    },
  };

  const cfg =
    statusConfig[response.status as keyof typeof statusConfig] ||
    statusConfig.completed;
  const StatusIcon = cfg.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {/* Status banner */}
      <div
        className={cn(
          "rounded-lg border-l-4 p-3 flex items-center gap-2",
          cfg.borderColor,
          cfg.bg,
        )}
      >
        <StatusIcon className="h-4 w-4" />
        <span className="text-sm font-medium">{cfg.label}</span>
        <span className="text-xs text-muted-foreground ml-auto font-mono">
          {response.request_id}
        </span>
      </div>

      {/* Final answer */}
      <div className="rounded-xl border border-border bg-card p-6 relative">
        <button
          onClick={handleCopy}
          className="absolute top-4 right-4 p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          aria-label="Copy answer"
        >
          {copied ? (
            <Check className="h-4 w-4 text-success" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
        </button>
        <MarkdownRenderer content={response.final_answer} />

        {responseCode && (
          <div className="mt-5 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Generated Code
            </div>
            <CodeBlock code={responseCode} language="python" />
          </div>
        )}
      </div>

      {/* Provenance */}
      {response.provenance.length > 0 && (
        <ProvenanceChain items={response.provenance} />
      )}

      {/* Adjudicator reasoning */}
      {response.adjudicator_reasoning && (
        <div className="space-y-2">
          <button
            onClick={() => setShowReasoning(!showReasoning)}
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            {showReasoning ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            {showReasoning ? "Hide" : "Show"} adjudicator reasoning
          </button>
          {showReasoning && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="rounded-lg border-l-2 border-primary pl-4 py-2 text-sm text-muted-foreground italic"
            >
              {response.adjudicator_reasoning}
            </motion.div>
          )}
        </div>
      )}

      {/* Metrics */}
      <MetricsStrip metrics={response.metrics} />
    </motion.div>
  );
};
