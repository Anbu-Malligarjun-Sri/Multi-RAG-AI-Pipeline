/**
 * Enhanced Dashboard Page
 * Comprehensive analytics and insights
 */

"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  TrendingUp,
  DollarSign,
  Clock,
  Zap,
  Activity,
  BarChart3,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { GlassCard, GlassPanel } from "@/components/ui/GlassCard";
import { MetricCard, CircularProgress, Sparkline, MiniBarChart } from "@/components/ui/DataViz";
import { getHistoryStats, getHistory } from "@/lib/history";
import { staggerContainer, staggerItem } from "@/lib/animations";

export default function EnhancedDashboardPage() {
  const stats = useMemo(() => getHistoryStats(), []);
  const history = useMemo(() => getHistory(), []);

  // Prepare chart data
  const recentActivity = useMemo(() => {
    return history
      .slice(0, 10)
      .reverse()
      .map((h) => h.response.metrics?.cost_usd || 0);
  }, [history]);

  const taskTypeData = useMemo(() => {
    return Object.entries(stats.taskTypeDistribution).map(([label, value]) => ({
      label,
      value,
      color: getTaskTypeColor(label),
    }));
  }, [stats]);

  const modelData = useMemo(() => {
    return Object.entries(stats.modelUsageCount)
      .slice(0, 5)
      .map(([label, value]) => ({
        label,
        value,
        color: getModelColor(label),
      }));
  }, [stats]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-1 px-4 py-6 max-w-7xl mx-auto w-full">
        {/* Header */}
        <motion.div
          className="mb-8"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-3xl font-bold mb-2 bg-gradient-to-r from-primary to-purple-500 bg-clip-text text-transparent">
            Analytics Dashboard
          </h1>
          <p className="text-muted-foreground">
            Comprehensive insights into your AI pipeline performance
          </p>
        </motion.div>

        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="space-y-8"
        >
          {/* Key Metrics */}
          <motion.div variants={staggerItem}>
            <h2 className="text-xl font-semibold mb-4">Overview</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label="Total Runs"
                value={stats.totalRuns.toLocaleString()}
                trend={stats.totalRuns > 0 ? "up" : "neutral"}
                icon={<Activity className="w-4 h-4" />}
                sparkline={recentActivity}
              />
              <MetricCard
                label="Total Cost"
                value={`$${stats.totalCost.toFixed(2)}`}
                trend={stats.totalCost > 0 ? "up" : "neutral"}
                icon={<DollarSign className="w-4 h-4" />}
              />
              <MetricCard
                label="Avg Latency"
                value={`${Math.round(stats.averageLatency)}ms`}
                trend={stats.averageLatency < 5000 ? "up" : "down"}
                icon={<Clock className="w-4 h-4" />}
              />
              <MetricCard
                label="Total Tokens"
                value={stats.totalTokens.toLocaleString()}
                trend="neutral"
                icon={<Zap className="w-4 h-4" />}
              />
            </div>
          </motion.div>

          {/* Charts Row */}
          <motion.div variants={staggerItem}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Task Type Distribution */}
              <GlassPanel gradient>
                <div className="p-6">
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <BarChart3 className="w-5 h-5" />
                    Task Distribution
                  </h3>
                  {taskTypeData.length > 0 ? (
                    <MiniBarChart data={taskTypeData} height={200} />
                  ) : (
                    <div className="h-[200px] flex items-center justify-center text-muted-foreground">
                      No data yet
                    </div>
                  )}
                  <div className="mt-4 space-y-2">
                    {taskTypeData.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="capitalize">{item.label}</span>
                        </div>
                        <span className="font-medium">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </GlassPanel>

              {/* Model Usage */}
              <GlassPanel gradient>
                <div className="p-6">
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5" />
                    Model Usage
                  </h3>
                  {modelData.length > 0 ? (
                    <div className="space-y-4">
                      {modelData.map((item, idx) => (
                        <div key={idx}>
                          <div className="flex items-center justify-between text-sm mb-2">
                            <span>{item.label}</span>
                            <span className="font-medium">{item.value} runs</span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <motion.div
                              className="h-full rounded-full"
                              style={{ backgroundColor: item.color }}
                              initial={{ width: 0 }}
                              animate={{
                                width: `${
                                  (item.value / Math.max(...modelData.map((d) => d.value))) * 100
                                }%`,
                              }}
                              transition={{ delay: idx * 0.1, duration: 0.8 }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="h-[200px] flex items-center justify-center text-muted-foreground">
                      No model data yet
                    </div>
                  )}
                </div>
              </GlassPanel>
            </div>
          </motion.div>

          {/* Performance Breakdown */}
          <motion.div variants={staggerItem}>
            <h2 className="text-xl font-semibold mb-4">Performance</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <GlassCard variant="premium">
                <div className="p-6 flex flex-col items-center">
                  <CircularProgress
                    value={Math.min(stats.averageLatency / 50, 100)}
                    max={100}
                    size={140}
                    color="hsl(var(--primary))"
                    showValue={false}
                  />
                  <div className="mt-4 text-center">
                    <div className="text-2xl font-bold">{Math.round(stats.averageLatency)}ms</div>
                    <div className="text-sm text-muted-foreground">Average Latency</div>
                  </div>
                </div>
              </GlassCard>

              <GlassCard variant="premium">
                <div className="p-6 flex flex-col items-center">
                  <CircularProgress
                    value={Math.min(stats.averageCost * 100, 100)}
                    max={100}
                    size={140}
                    color="hsl(var(--success))"
                    showValue={false}
                  />
                  <div className="mt-4 text-center">
                    <div className="text-2xl font-bold">${stats.averageCost.toFixed(3)}</div>
                    <div className="text-sm text-muted-foreground">Average Cost</div>
                  </div>
                </div>
              </GlassCard>

              <GlassCard variant="premium">
                <div className="p-6 flex flex-col items-center">
                  <CircularProgress
                    value={Math.min((stats.totalTokens / 1000000) * 100, 100)}
                    max={100}
                    size={140}
                    color="hsl(var(--warning))"
                    showValue={false}
                  />
                  <div className="mt-4 text-center">
                    <div className="text-2xl font-bold">
                      {(stats.totalTokens / 1000).toFixed(0)}K
                    </div>
                    <div className="text-sm text-muted-foreground">Total Tokens</div>
                  </div>
                </div>
              </GlassCard>
            </div>
          </motion.div>
        </motion.div>
      </main>
    </div>
  );
}

function getTaskTypeColor(taskType: string): string {
  const colors: Record<string, string> = {
    explanation: "#3b82f6",
    code: "#8b5cf6",
    summary: "#10b981",
    image: "#f59e0b",
    "multi-modal": "#ec4899",
  };
  return colors[taskType] || "#6b7280";
}

function getModelColor(model: string): string {
  if (model.includes("openai") || model.includes("gpt")) return "#10a37f";
  if (model.includes("gemini") || model.includes("google")) return "#4285f4";
  if (model.includes("claude") || model.includes("anthropic")) return "#d97757";
  return "#6b7280";
}
