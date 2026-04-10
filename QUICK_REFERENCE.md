# Quick Reference Guide - Multi-RAG AI Pipeline Enhancements

## 🚀 Quick Start

### Essential Keyboard Shortcuts
```
Ctrl + K          Open Command Palette
Ctrl + Enter      Run Pipeline
Ctrl + E          Export as JSON
Ctrl + S          Share Result
Ctrl + H          View History
Ctrl + D          View Dashboard
Ctrl + ,          Toggle Settings
Esc               Cancel/Close
```

### New Pages
- **Pipeline**: `/` - Main execution interface
- **History**: `/history` - View past executions with search & bookmarks
- **Dashboard**: `/dashboard` - Analytics and performance metrics

---

## 🎨 Component Quick Reference

### GlassCard
```tsx
import { GlassCard } from "@/components/ui/GlassCard";

<GlassCard variant="premium" glow hoverable>
  <div className="p-6">Content</div>
</GlassCard>
```

**Variants**: `default`, `premium`, `subtle`

### Toast Notifications
```tsx
import { useToast } from "@/components/ui/Toast";

const { success, error, warning, info } = useToast();

success("Title", "Description");
error("Error", "Something went wrong");
```

### Animations
```tsx
import { motion } from "framer-motion";
import { fadeInUp, staggerContainer, springs } from "@/lib/animations";

<motion.div variants={fadeInUp} transition={springs.smooth}>
  Content
</motion.div>
```

### Command Palette
```tsx
import { CommandPalette, useCommandPalette } from "@/components/ui/CommandPalette";

const commands = [
  {
    id: "action-1",
    label: "My Action",
    icon: Zap,
    category: "Actions",
    action: () => { /* do something */ },
  },
];

const palette = useCommandPalette(commands);
```

---

## 📊 Data Visualization

### MetricCard
```tsx
import { MetricCard } from "@/components/ui/DataViz";

<MetricCard
  label="Total Runs"
  value={100}
  trend="up"
  sparkline={[1, 2, 3, 4, 5]}
  icon={<Activity />}
/>
```

### CircularProgress
```tsx
import { CircularProgress } from "@/components/ui/DataViz";

<CircularProgress value={75} max={100} size={120} color="#3b82f6" />
```

### Sparkline
```tsx
import { Sparkline } from "@/components/ui/DataViz";

<Sparkline data={[1, 3, 2, 5, 4]} width={100} height={30} />
```

---

## 📤 Export & Share

### Export Functions
```tsx
import { exportAsJSON, exportAsMarkdown, generateShareLink } from "@/lib/export";

// Export as JSON
exportAsJSON(response);

// Export as Markdown
exportAsMarkdown(response, {
  includeMetrics: true,
  includeDebate: true,
  includeProvenance: true,
});

// Generate share link
const link = await generateShareLink(response);
```

---

## 🗂️ History Management

### Save to History
```tsx
import { saveToHistory } from "@/lib/history";

saveToHistory(prompt, taskType, response);
```

### Search History
```tsx
import { searchHistory, getHistoryStats } from "@/lib/history";

const results = searchHistory("query");
const stats = getHistoryStats();
```

### Bookmarks
```tsx
import { toggleBookmark, getBookmarkedItems } from "@/lib/history";

toggleBookmark(itemId);
const bookmarked = getBookmarkedItems();
```

---

## ⌨️ Keyboard Shortcuts

### Register Custom Shortcuts
```tsx
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";

useKeyboardShortcuts([
  {
    key: "p",
    ctrl: true,
    description: "Print",
    handler: handlePrint,
  },
]);
```

---

## 🎯 Animation Utilities

### Available Animations
```tsx
import {
  fadeInUp,
  fadeIn,
  scaleIn,
  slideInFromRight,
  slideInFromLeft,
  expandHeight,
  staggerContainer,
  staggerItem,
  cardHover,
} from "@/lib/animations";
```

### Spring Configurations
```tsx
import { springs } from "@/lib/animations";

// Available: default, bouncy, smooth, snappy, gentle
<motion.div transition={springs.bouncy}>
```

---

## 🎨 Tailwind Custom Classes

### Animation Classes
```css
animate-shimmer
animate-pulse-glow
animate-slide-up
animate-slide-down
animate-slide-left
animate-slide-right
animate-fade-in
animate-scale-in
animate-bounce-subtle
animate-glow
animate-spin-slow
animate-wiggle
```

### Backdrop Blur
```css
backdrop-blur-xs   /* 2px */
backdrop-blur-sm   /* 4px */
backdrop-blur-md   /* 12px */
backdrop-blur-xl   /* 24px */
backdrop-blur-2xl  /* 40px */
```

---

## 📱 Responsive Design

### Breakpoints
```tsx
// Mobile-first approach
className="w-full md:w-1/2 lg:w-1/3"

// useIsMobile hook
import { useIsMobile } from "@/hooks/useIsMobile";
const isMobile = useIsMobile();
```

---

## 🔧 Utility Functions

### Formatters
```tsx
import { formatCurrency, formatLatency } from "@/lib/formatters";

formatCurrency(0.0123); // "$0.0123"
formatLatency(1234);     // "1.23s"
```

### Copy to Clipboard
```tsx
import { copyToClipboard } from "@/lib/export";

await copyToClipboard("text to copy");
```

---

## 🎨 Color System

### Brand Colors
```tsx
className="text-brand-blue"    // Primary blue
className="text-brand-purple"  // Accent purple
className="text-brand-pink"    // Highlight pink
```

### Provider Colors
```tsx
className="text-provider-openai"  // OpenAI green
className="text-provider-gemini"  // Gemini blue
className="text-provider-claude"  // Claude orange
```

### Status Colors
```tsx
className="text-success"  // Green
className="text-warning"  // Yellow
className="text-info"     // Blue
className="text-destructive" // Red
```

---

## 📦 File Structure

```
frontend/src/
├── app/
│   ├── page.tsx              # Main pipeline page (enhanced)
│   ├── layout.tsx            # Root layout with ToastProvider
│   ├── history/
│   │   └── page.tsx          # History management page
│   └── dashboard/
│       └── enhanced-page.tsx # Analytics dashboard
├── components/
│   ├── ui/
│   │   ├── GlassCard.tsx     # Glassmorphism components
│   │   ├── DataViz.tsx       # Data visualization components
│   │   ├── Toast.tsx         # Toast notification system
│   │   └── CommandPalette.tsx # Command palette
│   └── features/
│       └── FeaturesShowcase.tsx # Feature highlights
├── lib/
│   ├── animations.ts         # Animation utilities
│   ├── export.ts             # Export & share functions
│   └── history.ts            # History management
└── hooks/
    └── useKeyboardShortcuts.ts # Keyboard shortcut system
```

---

## 🐛 Common Issues

### TypeScript Errors
- Ensure all new dependencies are properly imported
- Check that ToastProvider wraps the app in layout.tsx
- Verify Framer Motion types are installed

### Animation Not Working
- Confirm Framer Motion is installed: `npm install framer-motion`
- Check that components use `motion` prefix: `motion.div`
- Verify variants are properly defined

### Shortcuts Not Responding
- Ensure focus is not on an input element
- Check browser doesn't intercept the shortcut
- Verify preventDefault is set correctly

---

## 💡 Tips & Best Practices

1. **Performance**: Use `useMemo` and `useCallback` for expensive operations
2. **Animations**: Prefer CSS animations for simple effects, Framer Motion for complex
3. **Accessibility**: Always provide keyboard alternatives to mouse interactions
4. **Mobile**: Test on actual devices, not just browser dev tools
5. **Storage**: Be mindful of localStorage limits (typically 5-10MB)
6. **Exports**: Large exports may impact performance - consider pagination

---

## 🔗 Related Documentation

- Main README: `README.md`
- Full Enhancement Details: `ENHANCEMENTS.md`
- Frontend Design Prompt: `FRONTEND_DESIGN_PROMPT.md`

---

**Last Updated**: 2026-03-06  
**Version**: 2.0 Enhanced Edition
