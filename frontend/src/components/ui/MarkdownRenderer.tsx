import React from "react";
import { cn } from "@/lib/utils";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  className,
}) => {
  const html = content
    // Code blocks
    .replace(
      /```(\w*)\n([\s\S]*?)```/g,
      '<pre class="rounded-lg p-4 my-3 overflow-x-auto text-sm bg-muted font-mono"><code>$2</code></pre>',
    )
    // Inline code
    .replace(
      /`([^`]+)`/g,
      '<code class="px-1.5 py-0.5 rounded text-sm font-mono bg-muted">$1</code>',
    )
    // Headers
    .replace(
      /^### (.+)$/gm,
      '<h3 class="text-lg font-semibold mt-4 mb-2">$1</h3>',
    )
    .replace(
      /^## (.+)$/gm,
      '<h2 class="text-xl font-semibold mt-5 mb-2">$1</h2>',
    )
    .replace(
      /^# (.+)$/gm,
      '<h1 class="text-2xl font-bold mt-6 mb-3">$1</h1>',
    )
    // Bold & italic
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    // Tables
    .replace(/^\|(.+)\|$/gm, (match) => {
      const cells = match
        .split("|")
        .filter(Boolean)
        .map((c) => c.trim());
      if (cells.every((c) => /^[-:]+$/.test(c))) return "";
      const tag = "td";
      return `<tr>${cells.map((c) => `<${tag} class="p-2 border-b border-border">${c}</${tag}>`).join("")}</tr>`;
    })
    // Blockquotes
    .replace(
      /^> (.+)$/gm,
      '<blockquote class="pl-4 my-2 italic border-l-3 border-primary text-muted-foreground">$1</blockquote>',
    )
    // Unordered lists
    .replace(/^- (.+)$/gm, '<li class="ml-6 list-disc mb-1">$1</li>')
    .replace(/^\* (.+)$/gm, '<li class="ml-6 list-disc mb-1">$1</li>')
    // Ordered lists
    .replace(
      /^\d+\. (.+)$/gm,
      '<li class="ml-6 list-decimal mb-1">$1</li>',
    )
    // Paragraphs
    .replace(/\n\n/g, '</p><p class="mb-3 leading-relaxed">')
    .replace(/\n/g, "<br/>");

  return (
    <div
      className={cn("prose max-w-none", className)}
      dangerouslySetInnerHTML={{
        __html: `<p class="mb-3 leading-relaxed">${html}</p>`,
      }}
    />
  );
};
