/**
 * Advanced Keyboard Shortcuts System
 * Provides a powerful, context-aware keyboard shortcut system
 */

import { useEffect, useCallback, useRef } from "react";

export type ShortcutHandler = (event: KeyboardEvent) => void;

export interface Shortcut {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  meta?: boolean;
  description: string;
  handler: ShortcutHandler;
  enabled?: boolean;
  preventDefault?: boolean;
}

export interface ShortcutGroup {
  name: string;
  shortcuts: Shortcut[];
}

/**
 * Hook to register keyboard shortcuts
 */
export function useKeyboardShortcuts(shortcuts: Shortcut[], enabled = true) {
  const shortcutsRef = useRef(shortcuts);

  useEffect(() => {
    shortcutsRef.current = shortcuts;
  }, [shortcuts]);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      for (const shortcut of shortcutsRef.current) {
        if (shortcut.enabled === false) continue;

        const ctrlMatch = shortcut.ctrl ? event.ctrlKey || event.metaKey : !event.ctrlKey;
        const shiftMatch = shortcut.shift ? event.shiftKey : !event.shiftKey;
        const altMatch = shortcut.alt ? event.altKey : !event.altKey;
        const metaMatch = shortcut.meta ? event.metaKey : true;
        const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();

        if (ctrlMatch && shiftMatch && altMatch && metaMatch && keyMatch) {
          if (shortcut.preventDefault !== false) {
            event.preventDefault();
          }
          shortcut.handler(event);
          break;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled]);
}

/**
 * Hook for command palette functionality
 */
export function useCommandPalette(
  isOpen: boolean,
  onClose: () => void,
  shortcuts: Shortcut[]
) {
  useKeyboardShortcuts(
    [
      {
        key: "Escape",
        description: "Close command palette",
        handler: onClose,
        enabled: isOpen,
      },
    ],
    isOpen
  );

  return { shortcuts };
}

/**
 * Pre-defined shortcut groups for common actions
 */
export const defaultShortcuts = {
  navigation: [
    { key: "p", ctrl: true, description: "Open pipeline" },
    { key: "d", ctrl: true, description: "Open dashboard" },
    { key: "h", ctrl: true, description: "Open history" },
    { key: ",", ctrl: true, description: "Open settings" },
  ],
  actions: [
    { key: "Enter", ctrl: true, description: "Run pipeline" },
    { key: "k", ctrl: true, description: "Open command palette" },
    { key: "s", ctrl: true, description: "Save/bookmark result" },
    { key: "e", ctrl: true, description: "Export result" },
    { key: "Escape", description: "Cancel operation" },
  ],
  ui: [
    { key: "b", ctrl: true, description: "Toggle sidebar" },
    { key: "t", ctrl: true, description: "Toggle theme" },
    { key: "/", ctrl: true, description: "Focus search" },
  ],
} as const;

/**
 * Format shortcut for display
 */
export function formatShortcut(shortcut: Partial<Shortcut>): string {
  const keys: string[] = [];
  
  if (shortcut.ctrl) keys.push("Ctrl");
  if (shortcut.shift) keys.push("Shift");
  if (shortcut.alt) keys.push("Alt");
  if (shortcut.meta) keys.push("⌘");
  if (shortcut.key) keys.push(shortcut.key.toUpperCase());
  
  return keys.join(" + ");
}

/**
 * Detect operating system for correct modifier keys
 */
export function isMac(): boolean {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/.test(navigator.platform);
}

export function getModifierKey(): "Ctrl" | "⌘" {
  return isMac() ? "⌘" : "Ctrl";
}
