/**
 * Features Showcase Component
 * Highlights the enhanced capabilities of the Multi-RAG AI Pipeline
 */

"use client";

import { Fragment } from "react";
import { motion } from "framer-motion";
import {
  Zap,
  Shield,
  Layers,
  GitBranch,
  TrendingUp,
  Sparkles,
  Command,
  Download,
  Share2,
  Clock,
  DollarSign,
  FileText,
  Code2,
  Image,
  MessageSquare,
  BarChart3,
  History,
  Bookmark,
} from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { staggerContainer, staggerItem } from "@/lib/animations";

interface Feature {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  category: "core" | "ux" | "export" | "analytics";
}

const features: Feature[] = [
  {
    icon: Layers,
    title: "Multi-Provider LLM",
    description: "Leverage OpenAI, Gemini, and Claude simultaneously for comprehensive answers",
    category: "core",
  },
  {
    icon: GitBranch,
    title: "AI Debate System",
    description: "Models critique and improve each other's responses through structured rounds",
    category: "core",
  },
  {
    icon: Shield,
    title: "Sandboxed Execution",
    description: "Run code safely in isolated Docker containers with complete resource control",
    category: "core",
  },
  {
    icon: Command,
    title: "Command Palette",
    description: "Lightning-fast actions with Cmd+K spotlight-style interface",
    category: "ux",
  },
  {
    icon: Sparkles,
    title: "Glassmorphism UI",
    description: "Award-winning modern interface with smooth animations and blur effects",
    category: "ux",
  },
  {
    icon: Download,
    title: "Multi-Format Export",
    description: "Export results as JSON, Markdown, PDF, or print-ready HTML",
    category: "export",
  },
  {
    icon: Share2,
    title: "Instant Sharing",
    description: "Generate shareable links with one click for easy collaboration",
    category: "export",
  },
  {
    icon: History,
    title: "Execution History",
    description: "Track all pipeline runs with search, bookmarks, and detailed analytics",
    category: "analytics",
  },
  {
    icon: BarChart3,
    title: "Cost Analytics",
    description: "Real-time tracking of costs, tokens, latency, and model performance",
    category: "analytics",
  },
  {
    icon: TrendingUp,
    title: "Performance Metrics",
    description: "Visualize trends with sparklines, gauges, and custom data visualizations",
    category: "analytics",
  },
  {
    icon: Bookmark,
    title: "Smart Bookmarks",
    description: "Save and organize important results with tags and quick filters",
    category: "analytics",
  },
  {
    icon: Zap,
    title: "Keyboard Shortcuts",
    description: "Power-user shortcuts for all actions - Ctrl+Enter to run, Ctrl+E to export",
    category: "ux",
  },
];

const categoryLabels = {
  core: "Core Features",
  ux: "User Experience",
  export: "Export & Share",
  analytics: "Analytics & History",
};

const categoryColors = {
  core: "from-blue-500 to-cyan-500",
  ux: "from-purple-500 to-pink-500",
  export: "from-green-500 to-emerald-500",
  analytics: "from-orange-500 to-red-500",
};

export function FeaturesShowcase() {
  const groupedFeatures = features.reduce((acc, feature) => {
    if (!acc[feature.category]) {
      acc[feature.category] = [];
    }
    acc[feature.category].push(feature);
    return acc;
  }, {} as Record<string, Feature[]>);

  return (
    <div className="py-12 px-4">
      <motion.div
        className="max-w-6xl mx-auto"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {/* Header */}
        <motion.div className="text-center mb-12" variants={staggerItem}>
          <h2 className="text-4xl font-bold mb-4 bg-gradient-to-r from-primary via-purple-500 to-pink-500 bg-clip-text text-transparent">
            Enhanced Features
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            A comprehensive suite of features designed for production-grade AI orchestration
          </p>
        </motion.div>

        {/* Feature Categories */}
        {Object.entries(groupedFeatures).map(([category, categoryFeatures]) => (
          <motion.div key={category} className="mb-12" variants={staggerItem}>
            <div className="flex items-center gap-3 mb-6">
              <div
                className={`h-1 w-12 rounded-full bg-gradient-to-r ${
                  categoryColors[category as keyof typeof categoryColors]
                }`}
              />
              <h3 className="text-2xl font-semibold">
                {categoryLabels[category as keyof typeof categoryLabels]}
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {categoryFeatures.map((feature, index) => (
                <GlassCard key={index} variant="premium" glow hoverable>
                  <div className="p-6">
                    <div className="flex items-center gap-3 mb-3">
                      <div
                        className={`p-2 rounded-lg bg-gradient-to-br ${
                          categoryColors[category as keyof typeof categoryColors]
                        }`}
                      >
                        <feature.icon className="w-5 h-5 text-white" />
                      </div>
                      <h4 className="font-semibold">{feature.title}</h4>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </GlassCard>
              ))}
            </div>
          </motion.div>
        ))}

        {/* Quick Stats */}
        <motion.div
          className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4"
          variants={staggerItem}
        >
          {[
            { label: "Features", value: "12+", icon: Sparkles },
            { label: "Shortcuts", value: "10+", icon: Command },
            { label: "Export Formats", value: "4", icon: Download },
            { label: "Animations", value: "Smooth", icon: Zap },
          ].map((stat, index) => (
            <GlassCard key={index} variant="subtle">
              <div className="p-4 text-center">
                <stat.icon className="w-6 h-6 mx-auto mb-2 text-primary" />
                <div className="text-2xl font-bold mb-1">{stat.value}</div>
                <div className="text-xs text-muted-foreground">{stat.label}</div>
              </div>
            </GlassCard>
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
}

/**
 * Keyboard Shortcuts Help Panel
 */
export function ShortcutsPanel() {
  const shortcuts = [
    { keys: ["Ctrl", "K"], action: "Open command palette" },
    { keys: ["Ctrl", "Enter"], action: "Run pipeline" },
    { keys: ["Ctrl", "E"], action: "Export result as JSON" },
    { keys: ["Ctrl", "S"], action: "Share result" },
    { keys: ["Ctrl", "H"], action: "View history" },
    { keys: ["Ctrl", "D"], action: "View dashboard" },
    { keys: ["Ctrl", ","], action: "Toggle settings" },
    { keys: ["Esc"], action: "Cancel or close" },
  ];

  return (
    <GlassCard variant="premium" className="p-6">
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <Command className="w-5 h-5" />
        Keyboard Shortcuts
      </h3>
      <div className="space-y-2">
        {shortcuts.map((shortcut, index) => (
          <div
            key={index}
            className="flex items-center justify-between py-2 border-b border-border/50 last:border-0"
          >
            <span className="text-sm text-muted-foreground">{shortcut.action}</span>
            <div className="flex items-center gap-1">
              {shortcut.keys.map((key, i) => (
                <Fragment key={i}>
                  {i > 0 && <span className="text-xs text-muted-foreground">+</span>}
                  <kbd className="px-2 py-1 text-xs font-mono bg-muted border border-border rounded">
                    {key}
                  </kbd>
                </Fragment>
              ))}
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}
