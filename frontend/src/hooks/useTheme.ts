"use client";

import { useEffect, useState, useCallback } from "react";
import { useLocalStorage } from "./useLocalStorage";

type Theme = "light" | "dark";

export function useTheme() {
  const [theme, setThemeStored] = useLocalStorage<Theme>("theme", "dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
  }, [theme, mounted]);

  const toggleTheme = useCallback(() => {
    setThemeStored((prev) => (prev === "dark" ? "light" : "dark"));
  }, [setThemeStored]);

  return { theme: mounted ? theme : "dark", toggleTheme, mounted };
}
