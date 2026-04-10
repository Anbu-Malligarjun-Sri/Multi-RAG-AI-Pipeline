/**
 * Advanced Animation System
 * Consistent, sophisticated animations using Framer Motion
 */

import type { Variants, Transition } from "framer-motion";

// ─────────────────────────────────────────────────────────────────────
// Spring Configurations
// ─────────────────────────────────────────────────────────────────────

export const springs = {
  default: { type: "spring", stiffness: 300, damping: 30 } as Transition,
  bouncy: { type: "spring", stiffness: 400, damping: 15 } as Transition,
  smooth: { type: "spring", stiffness: 100, damping: 20 } as Transition,
  snappy: { type: "spring", stiffness: 500, damping: 40 } as Transition,
  gentle: { type: "spring", stiffness: 80, damping: 25 } as Transition,
};

// ─────────────────────────────────────────────────────────────────────
// Common Variants
// ─────────────────────────────────────────────────────────────────────

export const fadeInUp: Variants = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -24 },
};

export const fadeIn: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

export const scaleIn: Variants = {
  initial: { opacity: 0, scale: 0.9 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.9 },
};

export const slideInFromRight: Variants = {
  initial: { opacity: 0, x: 100 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 100 },
};

export const slideInFromLeft: Variants = {
  initial: { opacity: 0, x: -100 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -100 },
};

export const expandHeight: Variants = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1 },
  exit: { height: 0, opacity: 0 },
};

// ─────────────────────────────────────────────────────────────────────
// Staggered Container
// ─────────────────────────────────────────────────────────────────────

export const staggerContainer: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
  exit: {
    transition: {
      staggerChildren: 0.05,
      staggerDirection: -1,
    },
  },
};

export const staggerItem: Variants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 10 },
};

// ─────────────────────────────────────────────────────────────────────
// Complex Animations
// ─────────────────────────────────────────────────────────────────────

export const cardHover: Variants = {
  initial: {},
  hover: {
    y: -4,
    boxShadow: "0 20px 40px -12px rgba(0,0,0,0.3)",
    transition: springs.snappy,
  },
  tap: {
    scale: 0.98,
    transition: { duration: 0.1 },
  },
};

export const glowPulse: Variants = {
  initial: { opacity: 0.6 },
  animate: {
    opacity: [0.6, 1, 0.6],
    scale: [1, 1.05, 1],
    transition: {
      duration: 2,
      repeat: Infinity,
      ease: "easeInOut",
    },
  },
};

export const shimmer: Variants = {
  initial: {},
  animate: {
    backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
    transition: {
      duration: 3,
      repeat: Infinity,
      ease: "linear",
    },
  },
};

// ─────────────────────────────────────────────────────────────────────
// Utility Functions
// ─────────────────────────────────────────────────────────────────────

export function createStaggerDelay(index: number, baseDelay = 0.05): number {
  return index * baseDelay;
}

export function createWaveAnimation(totalItems: number) {
  return (index: number): Variants => ({
    initial: { opacity: 0, y: 20 },
    animate: {
      opacity: 1,
      y: 0,
      transition: {
        delay: (index / totalItems) * 0.5,
        ...springs.smooth,
      },
    },
  });
}

// ─────────────────────────────────────────────────────────────────────
// Gesture Animations
// ─────────────────────────────────────────────────────────────────────

export const swipeableCard = {
  drag: "x" as const,
  dragConstraints: { left: -100, right: 100 },
  dragElastic: 0.2,
  onDragEnd: (_: any, info: { offset: { x: number } }) => {
    if (Math.abs(info.offset.x) > 100) {
      return "swiped";
    }
    return "stay";
  },
};

// ─────────────────────────────────────────────────────────────────────
// Loading Animations
// ─────────────────────────────────────────────────────────────────────

export const spinnerVariants: Variants = {
  animate: {
    rotate: 360,
    transition: {
      duration: 1,
      repeat: Infinity,
      ease: "linear",
    },
  },
};

export const pulseVariants: Variants = {
  animate: {
    scale: [1, 1.15, 1],
    opacity: [0.7, 1, 0.7],
    transition: {
      duration: 1.5,
      repeat: Infinity,
      ease: "easeInOut",
    },
  },
};

export const dotBounce = (index: number): Variants => ({
  animate: {
    y: [0, -8, 0],
    transition: {
      duration: 0.6,
      repeat: Infinity,
      delay: index * 0.1,
      ease: "easeInOut",
    },
  },
});
