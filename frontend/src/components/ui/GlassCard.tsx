/**
 * Enhanced Glassmorphism Card Component
 * Modern card with glass effect, backdrop blur, and subtle animations
 */

"use client";

import { motion, type HTMLMotionProps } from "framer-motion";
import { type ReactNode } from "react";
import { cardHover } from "@/lib/animations";

interface GlassCardProps extends Omit<HTMLMotionProps<"div">, "children"> {
  children: ReactNode;
  variant?: "default" | "premium" | "subtle";
  glow?: boolean;
  hoverable?: boolean;
  className?: string;
}

export function GlassCard({
  children,
  variant = "default",
  glow = false,
  hoverable = true,
  className = "",
  ...props
}: GlassCardProps) {
  const variants = {
    default: "bg-card/80 backdrop-blur-xl border border-border/50",
    premium:
      "bg-gradient-to-br from-card/90 via-card/80 to-card/70 backdrop-blur-2xl border border-primary/20",
    subtle: "bg-card/50 backdrop-blur-md border border-border/30",
  };

  const glowClasses = glow
    ? "shadow-[0_0_50px_-12px] shadow-primary/30 hover:shadow-primary/40"
    : "";

  return (
    <motion.div
      className={`rounded-xl overflow-hidden transition-shadow duration-300 ${variants[variant]} ${glowClasses} ${className}`}
      variants={hoverable ? cardHover : undefined}
      initial="initial"
      whileHover={hoverable ? "hover" : undefined}
      whileTap={hoverable ? "tap" : undefined}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/**
 * Glass Panel - Larger container with glass effect
 */
interface GlassPanelProps {
  children: ReactNode;
  className?: string;
  gradient?: boolean;
}

export function GlassPanel({ children, className = "", gradient = false }: GlassPanelProps) {
  return (
    <div
      className={`relative rounded-2xl bg-card/70 backdrop-blur-2xl border border-border/50 ${
        gradient
          ? "before:absolute before:inset-0 before:bg-gradient-to-br before:from-primary/5 before:via-transparent before:to-accent/5 before:rounded-2xl before:pointer-events-none"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Floating Action Button with glass effect
 */
interface GlassFABProps {
  icon: ReactNode;
  label?: string;
  onClick?: () => void;
  className?: string;
}

export function GlassFAB({ icon, label, onClick, className = "" }: GlassFABProps) {
  return (
    <motion.button
      onClick={onClick}
      className={`group flex items-center gap-2 px-4 py-3 rounded-full bg-primary/90 backdrop-blur-xl border border-primary/20 text-primary-foreground font-medium shadow-lg hover:shadow-xl transition-shadow ${className}`}
      whileHover={{ scale: 1.05, y: -2 }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 20 }}
    >
      <span className="group-hover:scale-110 transition-transform">{icon}</span>
      {label && <span className="text-sm">{label}</span>}
    </motion.button>
  );
}

/**
 * Glass Badge
 */
interface GlassBadgeProps {
  children: ReactNode;
  variant?: "default" | "success" | "warning" | "error" | "info";
  className?: string;
}

export function GlassBadge({ children, variant = "default", className = "" }: GlassBadgeProps) {
  const variants = {
    default: "bg-muted/70 text-foreground",
    success: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
    warning: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20",
    error: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
    info: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium backdrop-blur-xl border ${variants[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * Glass Divider
 */
export function GlassDivider({ className = "" }: { className?: string }) {
  return (
    <div className={`relative h-px w-full ${className}`}>
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-border to-transparent" />
    </div>
  );
}
