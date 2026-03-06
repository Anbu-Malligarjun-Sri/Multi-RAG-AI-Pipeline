"use client";

import React from "react";
import { Activity, DollarSign, Zap, Clock, CheckCircle } from "lucide-react";
import { formatNumber, formatCurrency, formatLatency, formatPercent } from "@/lib/formatters";
import type { DashboardAnalytics } from "@/types/api";
import { motion } from "framer-motion";

interface KpiCardsProps {
  analytics: DashboardAnalytics;
}

const kpis = [
  {
    key: "total_requests",
    label: "Total Requests",
    icon: Activity,
    format: formatNumber,
    colorClass: "text-info",
  },
  {
    key: "total_cost_usd",
    label: "Total Cost",
    icon: DollarSign,
    format: formatCurrency,
    colorClass: "text-success",
  },
  {
    key: "total_tokens",
    label: "Total Tokens",
    icon: Zap,
    format: formatNumber,
    colorClass: "text-brand-purple",
  },
  {
    key: "avg_latency_ms",
    label: "Avg Latency",
    icon: Clock,
    format: formatLatency,
    colorClass: "text-warning",
  },
  {
    key: "success_rate",
    label: "Success Rate",
    icon: CheckCircle,
    format: formatPercent,
    colorClass: "text-success",
  },
] as const;

export const KpiCards: React.FC<KpiCardsProps> = ({ analytics }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
    {kpis.map((kpi, i) => {
      const Icon = kpi.icon;
      const value = analytics[kpi.key as keyof DashboardAnalytics] as number;
      return (
        <motion.div
          key={kpi.key}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.06 }}
          className="rounded-xl border border-border bg-card p-4"
        >
          <div className="flex items-center gap-1.5 mb-2">
            <Icon className={`h-4 w-4 ${kpi.colorClass}`} />
            <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              {kpi.label}
            </span>
          </div>
          <span className="text-2xl font-bold">{kpi.format(value)}</span>
        </motion.div>
      );
    })}
  </div>
);
