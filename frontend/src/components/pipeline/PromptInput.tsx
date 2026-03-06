"use client";

import React, { useRef, useEffect, useCallback, useState } from "react";
import { Paperclip, Send, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { TONE_OPTIONS } from "@/lib/constants";

interface PromptInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  isRunning: boolean;
  disabled?: boolean;
  tone: string;
  onToneChange: (tone: string) => void;
}

export const PromptInput: React.FC<PromptInputProps> = ({
  value,
  onChange,
  onSubmit,
  onCancel,
  isRunning,
  disabled,
  tone,
  onToneChange,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showTone, setShowTone] = useState(false);

  const autoResize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 72), 288)}px`;
  }, []);

  useEffect(() => autoResize(), [value, autoResize]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (!disabled && !isRunning && value.trim()) onSubmit();
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm focus-within:ring-2 focus-within:ring-primary/30 transition-shadow">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask anything — your prompt will be sent to multiple AI models simultaneously for debate and synthesis..."
        className="w-full resize-none bg-transparent px-4 pt-4 pb-2 text-sm outline-none placeholder:text-muted-foreground min-h-[72px]"
        rows={3}
        disabled={isRunning}
      />

      <div className="flex items-center justify-between px-3 pb-3">
        <div className="flex items-center gap-2">
          <button
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="Upload document"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <div className="relative">
            <button
              onClick={() => setShowTone(!showTone)}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              {tone === "Auto" ? "Auto tone" : tone}
              <ChevronDown className="h-3 w-3" />
            </button>
            {showTone && (
              <div className="absolute top-full left-0 mt-1 py-1 bg-popover border border-border rounded-lg shadow-lg z-10 min-w-[120px]">
                {TONE_OPTIONS.map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      onToneChange(t);
                      setShowTone(false);
                    }}
                    className={cn(
                      "block w-full text-left px-3 py-1.5 text-xs hover:bg-muted transition-colors",
                      tone === t && "text-primary font-medium",
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>

          <span className="text-xs text-muted-foreground">
            {value.length.toLocaleString()} / 50,000
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isRunning && onCancel && (
            <button
              onClick={onCancel}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-destructive text-destructive hover:bg-destructive/10 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          )}

          <button
            onClick={onSubmit}
            disabled={disabled || isRunning || !value.trim()}
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200",
              "bg-gradient-to-r from-brand-blue via-brand-purple to-brand-pink text-white",
              "hover:shadow-lg hover:shadow-primary/25 hover:scale-[1.02]",
              "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:shadow-none",
            )}
          >
            {isRunning ? (
              <>
                <span className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                Run Pipeline
              </>
            )}
          </button>

          {!isRunning && (
            <span className="text-[10px] text-muted-foreground hidden sm:inline">
              Ctrl+↵
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
