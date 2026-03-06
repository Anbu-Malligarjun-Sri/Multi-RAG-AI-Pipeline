"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sun, Moon, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusDot } from "@/components/ui/StatusDot";
import { useTheme } from "@/hooks/useTheme";
import { useHealthCheck } from "@/hooks/useHealthCheck";
import { Chip } from "@/components/ui/Chip";

interface NavbarProps {
  onToggleSettings?: () => void;
  showSettingsToggle?: boolean;
}

const NAV_LINKS = [
  { href: "/", label: "Pipeline" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "#", label: "Documents", comingSoon: true },
];

export const Navbar: React.FC<NavbarProps> = ({
  onToggleSettings,
  showSettingsToggle,
}) => {
  const { theme, toggleTheme } = useTheme();
  const health = useHealthCheck();
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 glass border-b border-border/50">
      <div className="flex h-14 items-center justify-between px-4 lg:px-6">
        {/* Left: Logo */}
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-brand-blue via-brand-purple to-brand-pink flex items-center justify-center">
            <span className="text-sm font-bold text-white">M</span>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <span className="font-semibold text-sm">Multi-RAG AI Pipeline</span>
            <Chip label="v0.1.0" size="sm" />
          </div>
        </div>

        {/* Center: Nav links */}
        <nav className="flex items-center gap-1">
          {NAV_LINKS.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.comingSoon ? "#" : link.href}
                className={cn(
                  "relative px-3 py-2 text-sm font-medium rounded-md transition-colors",
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                  link.comingSoon && "cursor-default opacity-60",
                )}
                onClick={
                  link.comingSoon ? (e) => e.preventDefault() : undefined
                }
              >
                <span className="flex items-center gap-1.5">
                  {link.label}
                  {link.comingSoon && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                      soon
                    </span>
                  )}
                </span>
                {isActive && (
                  <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-gradient-to-r from-brand-blue via-brand-purple to-brand-pink" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <StatusDot
              status={health.status === "checking" ? "checking" : health.status}
            />
            <span className="hidden sm:inline">
              {health.status === "online" ? "API" : health.status}
            </span>
          </div>

          <button
            onClick={toggleTheme}
            className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {showSettingsToggle && (
            <button
              onClick={onToggleSettings}
              className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              aria-label="Toggle settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
