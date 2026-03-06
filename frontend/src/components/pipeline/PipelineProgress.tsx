"use client";

import React from "react";
import { Clock, DollarSign } from "lucide-react";
import { PipelineStepper } from "./PipelineStepper";
import { ModelCard } from "./ModelCard";
import { formatCurrency, formatLatency } from "@/lib/formatters";
import type { PipelineState } from "@/types/api";
import { motion, AnimatePresence } from "framer-motion";

interface PipelineProgressProps {
  state: PipelineState;
}

export const PipelineProgress: React.FC<PipelineProgressProps> = ({
  state,
}) => {
  if (!state.isRunning && state.modelCards.length === 0 && !state.response)
    return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">
          Pipeline Progress
        </h3>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          {state.isRunning && (
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {formatLatency(state.elapsedMs)}
            </span>
          )}
          {state.totalCost > 0 && (
            <span className="flex items-center gap-1">
              <DollarSign className="h-3.5 w-3.5" />
              {formatCurrency(state.totalCost)}
            </span>
          )}
        </div>
      </div>

      {/* Stepper */}
      <PipelineStepper steps={state.steps} />

      {/* Model Cards Grid */}
      <AnimatePresence>
        {state.modelCards.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {state.modelCards.map((card, i) => (
              <motion.div
                key={card.model}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05, duration: 0.3 }}
              >
                <ModelCard card={card} />
              </motion.div>
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Error */}
      {state.error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {state.error}
        </div>
      )}
    </motion.div>
  );
};
