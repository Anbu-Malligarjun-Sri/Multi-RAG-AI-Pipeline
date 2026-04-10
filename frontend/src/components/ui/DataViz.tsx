/**
 * Advanced Data Visualization Components
 * Custom SVG-based charts without external dependencies
 */

"use client";

import { motion } from "framer-motion";
import { type ReactNode } from "react";

// ─────────────────────────────────────────────────────────────────────
// Animated Number Counter
// ─────────────────────────────────────────────────────────────────────

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function AnimatedNumber({
  value,
  duration = 1,
  decimals = 0,
  prefix = "",
  suffix = "",
  className = "",
}: AnimatedNumberProps) {
  return (
    <motion.span
      className={className}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration }}
      >
        {prefix}
        {value.toFixed(decimals)}
        {suffix}
      </motion.span>
    </motion.span>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Sparkline Chart
// ─────────────────────────────────────────────────────────────────────

interface SparklineProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  fillOpacity?: number;
  strokeWidth?: number;
  className?: string;
}

export function Sparkline({
  data,
  width = 100,
  height = 30,
  color = "#3b82f6",
  fillOpacity = 0.2,
  strokeWidth = 2,
  className = "",
}: SparklineProps) {
  if (data.length === 0) return null;

  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;

  const points = data
    .map((value, index) => {
      const x = (index / (data.length - 1)) * width;
      const y = height - ((value - min) / range) * height;
      return `${x},${y}`;
    })
    .join(" ");

  const pathD = `M ${points}`;
  const areaD = `${pathD} L ${width},${height} L 0,${height} Z`;

  return (
    <svg
      width={width}
      height={height}
      className={className}
      viewBox={`0 0 ${width} ${height}`}
    >
      <motion.path
        d={areaD}
        fill={color}
        fillOpacity={fillOpacity}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      />
      <motion.polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1, ease: "easeOut" }}
      />
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Circular Progress
// ─────────────────────────────────────────────────────────────────────

interface CircularProgressProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  showValue?: boolean;
  label?: string;
  className?: string;
}

export function CircularProgress({
  value,
  max = 100,
  size = 120,
  strokeWidth = 8,
  color = "#3b82f6",
  trackColor = "#e5e7eb",
  showValue = true,
  label,
  className = "",
}: CircularProgressProps) {
  const percentage = Math.min((value / max) * 100, 100);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;
  const center = size / 2;

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Track */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
          className="opacity-30"
        />
        {/* Progress */}
        <motion.circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1, ease: "easeOut" }}
        />
      </svg>
      {(showValue || label) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {showValue && (
            <div className="text-2xl font-bold">{percentage.toFixed(0)}%</div>
          )}
          {label && <div className="text-xs text-muted-foreground mt-1">{label}</div>}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Mini Bar Chart
// ─────────────────────────────────────────────────────────────────────

interface MiniBarChartProps {
  data: Array<{ label: string; value: number; color?: string }>;
  height?: number;
  className?: string;
}

export function MiniBarChart({ data, height = 60, className = "" }: MiniBarChartProps) {
  const maxValue = Math.max(...data.map((d) => d.value));

  return (
    <div className={`flex items-end gap-1 ${className}`} style={{ height }}>
      {data.map((item, index) => {
        const barHeight = (item.value / maxValue) * 100;
        const color = item.color || "#3b82f6";

        return (
          <motion.div
            key={index}
            className="flex-1 rounded-t relative group cursor-pointer"
            style={{ backgroundColor: color }}
            initial={{ height: 0 }}
            animate={{ height: `${barHeight}%` }}
            transition={{ delay: index * 0.05, duration: 0.5, ease: "easeOut" }}
            whileHover={{ opacity: 0.8 }}
          >
            <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-black/80 text-white text-xs rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
              {item.label}: {item.value}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Metric Card with Trend
// ─────────────────────────────────────────────────────────────────────

interface MetricCardProps {
  label: string;
  value: string | number;
  change?: number;
  trend?: "up" | "down" | "neutral";
  sparkline?: number[];
  icon?: ReactNode;
  className?: string;
}

export function MetricCard({
  label,
  value,
  change,
  trend,
  sparkline,
  icon,
  className = "",
}: MetricCardProps) {
  const trendColors = {
    up: "text-green-600 dark:text-green-400",
    down: "text-red-600 dark:text-red-400",
    neutral: "text-muted-foreground",
  };

  const trendColor = trend ? trendColors[trend] : "";

  return (
    <motion.div
      className={`p-4 rounded-xl bg-card border border-border ${className}`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2 }}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="text-sm text-muted-foreground">{label}</div>
        {icon && <div className="text-muted-foreground">{icon}</div>}
      </div>
      
      <div className="text-2xl font-bold mb-1">{value}</div>
      
      <div className="flex items-center justify-between">
        {change !== undefined && (
          <div className={`text-sm font-medium ${trendColor}`}>
            {change > 0 ? "+" : ""}
            {change}%
          </div>
        )}
        {sparkline && <Sparkline data={sparkline} width={60} height={20} />}
      </div>
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Radial Progress (Semi-circle gauge)
// ─────────────────────────────────────────────────────────────────────

interface RadialGaugeProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  className?: string;
}

export function RadialGauge({
  value,
  max = 100,
  size = 160,
  strokeWidth = 12,
  color = "#3b82f6",
  label,
  className = "",
}: RadialGaugeProps) {
  const percentage = Math.min((value / max) * 100, 100);
  const radius = (size - strokeWidth) / 2;
  const circumference = Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;
  const center = size / 2;

  return (
    <div className={`relative inline-flex flex-col items-center ${className}`}>
      <svg width={size} height={size / 2 + strokeWidth} className="transform">
        {/* Track */}
        <path
          d={`M ${strokeWidth / 2} ${center} A ${radius} ${radius} 0 0 1 ${
            size - strokeWidth / 2
          } ${center}`}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className="opacity-30"
        />
        {/* Progress */}
        <motion.path
          d={`M ${strokeWidth / 2} ${center} A ${radius} ${radius} 0 0 1 ${
            size - strokeWidth / 2
          } ${center}`}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.5, ease: "easeOut" }}
        />
      </svg>
      <div className="text-center -mt-8">
        <div className="text-3xl font-bold">{percentage.toFixed(0)}%</div>
        {label && <div className="text-sm text-muted-foreground mt-1">{label}</div>}
      </div>
    </div>
  );
}
