"use client";

import React from "react";
import { Zap, DollarSign, Clock, Cpu, MessageCircle } from "lucide-react";
import { formatNumber, formatCurrency, formatLatency } from "@/lib/formatters";
import type { CostMetrics } from "@/types/api";
import { motion } from "framer-motion";

interface MetricsStripProps {
  metrics: CostMetrics;
}

const items = [
  {
    key: "total_tokens",
    label: "Total Tokens",
    icon: Zap,
    format: (v: number) => formatNumber(v),
    color: "text-brand-purple",
  },
  {
    key: "cost_usd",
    label: "Total Cost",
    icon: DollarSign,
    format: (v: number) => formatCurrency(v),
    color: "text-success",
  },
  {
    key: "latency_total_ms",
    label: "Latency",
    icon: Clock,
    format: (v: number) => formatLatency(v),
    color: "text-warning",
  },
  {
    key: "models_called",
    label: "Models Used",
    icon: Cpu,
    format: (v: number) => String(v),
    color: "text-info",
  },
  {
    key: "debate_rounds_executed",
    label: "Debate Rounds",
    icon: MessageCircle,
    format: (v: number) => String(v),
    color: "text-brand-pink",
  },
] as const;

export const MetricsStrip: React.FC<MetricsStripProps> = ({ metrics }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
    {items.map((item, i) => {
      const Icon = item.icon;
      const value = metrics[item.key as keyof CostMetrics] as number;
      return (
        <motion.div
          key={item.key}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }}
          className="rounded-lg border border-border bg-card p-3"
        >
          <div className="flex items-center gap-1.5 mb-1">
            <Icon className={`h-3.5 w-3.5 ${item.color}`} />
            <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              {item.label}
            </span>
          </div>
          <span className="text-lg font-bold">{item.format(value)}</span>
        </motion.div>
      );
    })}
  </div>
);
