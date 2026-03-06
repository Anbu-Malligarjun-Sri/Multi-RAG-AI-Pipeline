# System-Level Prompt: Award-Winning Frontend Design for Multi-RAG AI Pipeline

> **Purpose**: This is a comprehensive, self-contained system prompt for an AI to design and implement a master-level, award-winning frontend for the Multi-RAG AI Pipeline application. The AI should focus **exclusively on the frontend** — all backend APIs and data contracts are defined below. No further questions should be necessary.

---

## 1. PROJECT IDENTITY & VISION

### 1.1 What This Application Is

**Multi-RAG AI Pipeline** is a production-grade web application that sends a single user prompt to **multiple Large Language Model providers simultaneously** (OpenAI GPT-4o, Google Gemini, Anthropic Claude), orchestrates **structured debate/rebuttal rounds** between the models, then uses an **adjudicator model** to synthesize the single best final answer — all with full provenance tracking, cost metering, and real-time streaming progress.

### 1.2 Design Vision

Create an interface that is:

- **Award-winning caliber** — worthy of Awwwards Site of the Day, FWA, or CSS Design Awards
- **Futuristic yet functional** — convey the sophistication of multi-AI orchestration without sacrificing usability
- **Data-rich but uncluttered** — surface complex pipeline metrics, debate logs, per-model outputs, and provenance chains without overwhelming the user
- **Animated and alive** — the UI should feel like a living AI command center with purposeful micro-interactions, not a static form
- **Dark-mode-first** with a polished light mode variant
- **Fully responsive** — desktop-first with graceful tablet and mobile adaptations

### 1.3 Design Inspiration Keywords

Neural networks, command centers, satellite telemetry dashboards, Bloomberg terminal aesthetics, Vercel's design language, Linear app polish, Raycast fluidity, Stripe dashboard clarity, Figma's collaborative presence indicators.

---

## 2. TECH STACK (Frontend Only)

| Layer | Technology | Version |
|---|---|---|
| Framework | **Next.js** (App Router) | 16.x |
| Language | **TypeScript** | 5.5+ |
| Styling | **Tailwind CSS** | 3.4+ |
| Utility | `clsx` + `tailwind-merge` via `cn()` helper | — |
| Icons | **Lucide React** (already installed) | 0.400+ |
| React | 19.x | — |
| Build | Next.js built-in | — |
| Path alias | `@/*` → `./src/*` | — |

### 2.1 Constraints

- **No additional UI library** unless explicitly justified (no shadcn/ui, Radix, MUI, Chakra, etc. — build custom components for full design control)
- **No charting library** — build custom SVG/CSS visualizations for the dashboard charts to maintain design cohesion
- All animations should use **CSS transitions/animations** or **Framer Motion** (may be added)
- The frontend proxies API calls to the backend via Next.js rewrites: `/api/v1/:path*` → `http://localhost:8000/api/v1/:path*`
- WebSocket connects directly to `ws://localhost:8000/api/v1/ws/pipeline`

---

## 3. COMPLETE BACKEND API CONTRACT

The frontend must consume the following APIs. Every field, type, and enum is documented below. **Do not invent additional fields or endpoints.**

### 3.1 Enums

```typescript
type TaskType = "code" | "image" | "explanation" | "summarization" | "multi";

type RequestStatus = "pending" | "processing" | "completed" | "failed" | "partial";

type DebateStrategy =
  | "parallel_adjudicate"   // All models answer, then adjudicator picks best
  | "round_robin"           // Each model rebuts the next in sequence
  | "pairwise_rebuttal"     // Every pair of models rebuts each other (exhaustive)
  | "weighted_ensemble";    // Weight answers by confidence, no explicit debate
```

### 3.2 Request Types

```typescript
interface UserAPIKeys {
  openai?: string;   // e.g., "sk-..."
  gemini?: string;   // e.g., "AIza..."
  claude?: string;   // e.g., "sk-ant-..."
}

interface RequestOptions {
  models: string[];                    // e.g., ["openai:gpt-4o", "gemini:gemini-1.5-pro", "claude:claude-sonnet-4-20250514"]
  debate_rounds: number;               // 0–3
  debate_strategy: DebateStrategy;
  max_cost_usd: number;                // 0.1–100.0
  max_tokens: number;                  // 100–32000
  temperature: number;                 // 0.0–2.0
  include_provenance: boolean;
  run_sandbox: boolean;
}

interface MultiRAGRequest {
  prompt: string;                      // 1–50,000 characters
  task_type: TaskType;
  context_docs?: string[];             // Pre-uploaded document IDs
  user_api_keys?: UserAPIKeys;
  options: RequestOptions;
  tone?: string;                       // e.g., "formal", "casual", "technical" (max 100 chars)
}
```

### 3.3 Response Types

```typescript
interface ModelOutput {
  model: string;              // e.g., "gpt-4o"
  provider: string;           // "openai" | "gemini" | "claude"
  answer: string;             // Full answer text
  rationale: string[];        // 2–4 bullet points explaining reasoning
  confidence: number;         // 0.00–1.00
  provenance: string[];       // Source document references, e.g., ["DOC_1", "web:..."]
  executable_code?: string;   // Runnable code (for code tasks)
  tokens_used: number;
  cost_usd: number;
  latency_ms: number;
}

interface DebateEntry {
  round: number;              // 1-indexed round number
  model: string;              // Which model made this rebuttal
  rebuttal_points: string[];  // Up to 3 disagreement points
  revised_answer?: string;    // Only present if model changed its answer
  changed_answer: boolean;    // Whether the model revised its position
}

interface ProvenanceItem {
  model: string;              // Which model contributed
  contribution: string;       // What it contributed to the final answer
}

interface CostMetrics {
  total_tokens: number;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number;
  models_called: number;
  debate_rounds_executed: number;
  latency_total_ms: number;
}

interface MultiRAGResponse {
  request_id: string;                          // UUID
  status: RequestStatus;
  final_answer: string;
  adjudicator_reasoning?: string;              // Why the adjudicator chose this synthesis
  provenance: ProvenanceItem[];
  per_model: Record<string, ModelOutput>;      // Keyed by model spec, e.g., "openai:gpt-4o"
  debate_log: DebateEntry[];
  metrics: CostMetrics;
  created_at: string;                          // ISO 8601
}

interface ErrorResponse {
  request_id: string;
  status: string;              // Always "error"
  error_code: string;
  message: string;
  details?: Record<string, unknown>;
}
```

### 3.4 API Endpoints

#### `POST /api/v1/multi-rag`
- **Purpose**: Run the full multi-RAG pipeline (non-streaming fallback)
- **Request Body**: `MultiRAGRequest`
- **Response**: `MultiRAGResponse`
- **Error Codes**: 400 (too many model calls, cost limit exceeded), 429 (rate limited), 500 (pipeline error)

#### `WebSocket /api/v1/ws/pipeline`
- **Purpose**: Real-time streaming pipeline execution
- **Protocol**:
  1. Client connects to `ws://localhost:8000/api/v1/ws/pipeline`
  2. Client sends JSON: `MultiRAGRequest`
  3. Server streams typed events (see §3.5)
  4. Final event is `pipeline_complete` with full `MultiRAGResponse`
  5. Connection closes

#### `POST /api/v1/documents/upload`
- **Purpose**: Upload a document (PDF, DOCX, TXT, MD) for RAG indexing
- **Request**: `multipart/form-data` with `file` field
- **Response**: `{ document_id: string, filename: string, chunks_created: number, status: "indexed" }`
- **Limits**: Max 50 MB per file

#### `POST /api/v1/auth/signup`
- **Request**: `{ email: string, password: string (min 8 chars), name?: string }`
- **Response**: `{ access_token: string, refresh_token: string, token_type: "bearer", expires_in: number }`

#### `POST /api/v1/auth/login`
- **Request**: `{ email: string, password: string }`
- **Response**: Same as signup

#### `POST /api/v1/auth/refresh`
- **Request**: `{ refresh_token: string }`
- **Response**: New token pair

#### `GET /api/v1/health`
- **Response**: `{ status: "ok", version: "0.1.0", environment: "development" }`

#### `GET /api/v1/dashboard/history?limit=20&offset=0`
- **Response**:
```typescript
{
  total: number;
  limit: number;
  offset: number;
  items: Array<{
    id: string;
    prompt: string;                    // First 200 chars
    task_type: string;
    models: string[];
    debate_rounds: number;
    debate_strategy: string;
    status: string;
    final_answer_preview: string;      // First 200 chars
    total_tokens: number;
    cost_usd: number;
    latency_ms: number;
    models_used: number;
    debate_rounds_executed: number;
    created_at: string;                // ISO 8601
  }>;
}
```

#### `GET /api/v1/dashboard/analytics`
- **Response**:
```typescript
{
  total_requests: number;
  total_cost_usd: number;
  total_tokens: number;
  avg_latency_ms: number;
  success_rate: number;                // 0.0–1.0
  model_distribution: Record<string, number>;
  task_type_distribution: Record<string, number>;
  cost_over_time: Array<{ timestamp: string; cost_usd: number; tokens: number }>;
  top_models_by_usage: Array<{ model: string; count: number }>;
}
```

#### `GET /api/v1/dashboard/request/{request_id}`
- **Response**: `{ found: boolean; request: HistoryItem | null }`

### 3.5 WebSocket Streaming Events

The WebSocket streams these typed events as the pipeline executes. Each event has this shape:

```typescript
interface PipelineEvent {
  event: PipelineEventType;
  request_id: string;
  timestamp: string;        // ISO 8601
  data: Record<string, any>;
}
```

**Event sequence and data payloads:**

| Event | Phase | `data` fields |
|---|---|---|
| `pipeline_start` | Pipeline begins | `models: string[]`, `debate_rounds: number`, `task_type: string` |
| `retrieval_start` | RAG retrieval begins | *(none)* |
| `retrieval_complete` | RAG retrieval done | `chunks_found: number`, `warning?: string` |
| `model_start` | Individual model call begins | `model: string` |
| `model_complete` | Individual model call done | `model: string`, `answer_preview: string` (first 200 chars), `confidence: number`, `tokens: number`, `cost_usd: number`, `latency_ms: number`, `error?: string` |
| `debate_round_start` | Debate round begins | `round: number` |
| `debate_round_complete` | Debate round ends | `round: number`, `entries: DebateEntry[]` |
| `adjudication_start` | Adjudicator begins | *(none)* |
| `adjudication_complete` | Adjudicator done | `final_answer_preview: string` (first 300 chars) |
| `pipeline_complete` | Full pipeline done | `response: MultiRAGResponse` |
| `pipeline_error` | Pipeline failed | `message: string` |

---

## 4. AVAILABLE LLM MODELS

The frontend must present these models for selection. Group them by provider with clear visual distinction.

| Provider | Model ID (sent to API) | Display Name | Relative Cost |
|---|---|---|---|
| **OpenAI** | `openai:gpt-4o` | GPT-4o | $$ |
| **OpenAI** | `openai:gpt-4o-mini` | GPT-4o Mini | $ |
| **OpenAI** | `openai:gpt-4-turbo` | GPT-4 Turbo | $$$ |
| **Google** | `gemini:gemini-1.5-pro` | Gemini 1.5 Pro | $$ |
| **Google** | `gemini:gemini-1.5-flash` | Gemini 1.5 Flash | $ |
| **Google** | `gemini:gemini-2.0-flash` | Gemini 2.0 Flash | $ |
| **Anthropic** | `claude:claude-sonnet-4-20250514` | Claude Sonnet 4 | $$ |
| **Anthropic** | `claude:claude-3-haiku-20240307` | Claude 3 Haiku | $ |
| **Anthropic** | `claude:claude-3-opus-20240229` | Claude 3 Opus | $$$$ |

**Provider brand colors** (use for visual distinction):
- OpenAI: `#10A37F` (green)
- Google/Gemini: `#4285F4` (blue), `#EA4335` (red), `#FBBC04` (yellow), `#34A853` (green) — use blue as primary
- Anthropic/Claude: `#D97757` (terracotta/orange)

---

## 5. APPLICATION PAGES & ROUTES

### 5.1 Page Structure

| Route | Page | Purpose |
|---|---|---|
| `/` | **Pipeline (Main)** | The primary interaction page — prompt input, settings, streaming progress, results, debate timeline |
| `/dashboard` | **Dashboard** | Usage analytics, request history, cost tracking, model performance |
| *(future)* `/documents` | **Document Manager** | Upload and manage documents for RAG context |
| *(future)* `/auth/login` | **Login** | Authentication page |
| *(future)* `/auth/signup` | **Signup** | Registration page |

---

## 6. DETAILED PAGE & COMPONENT SPECIFICATIONS

### 6.1 Global Layout (`layout.tsx`)

**Structure:**
- Full-viewport height layout with a persistent **top navigation bar** and a **main content area**
- Navigation bar is **sticky**, **glass-morphism** (backdrop-blur + semi-transparent background), with a subtle bottom border
- Dark mode by default, with a theme toggle in the nav bar

**Navigation Bar Contents (left to right):**
1. **Logo/Brand** — An animated logo mark (abstract neural network icon or stylized "M" with gradient) + "Multi-RAG AI Pipeline" text + version badge ("v0.1.0")
2. **Navigation Links** — "Pipeline" (active state), "Dashboard", "Documents" (with "coming soon" badge)
3. **Right-side actions** — Theme toggle (sun/moon icon), health status indicator (green dot if API healthy, red if not — poll `GET /health` every 30s), user avatar/login button

**Design Details:**
- Nav height: 56–64px
- Logo gradient: `from-blue-500 via-purple-500 to-pink-500`
- Glass effect: `bg-slate-900/80 backdrop-blur-xl border-b border-white/5`
- Active nav link: Subtle bottom border indicator with brand gradient
- Transition: All interactive elements have 150ms ease transitions

### 6.2 Pipeline Page (`/` — Main Page)

This is the centerpiece of the application. It has a **three-section layout**:

```
┌────────────────────────────────────────────────────────────────────┐
│                        Navigation Bar                              │
├──────────────────────────────────────┬─────────────────────────────┤
│                                      │                             │
│         Main Content Area            │    Settings Sidebar         │
│                                      │    (collapsible, 320px)     │
│  ┌──────────────────────────────┐    │                             │
│  │   Task Type Selector         │    │  ┌───────────────────────┐  │
│  └──────────────────────────────┘    │  │  API Keys             │  │
│                                      │  │  Model Selection      │  │
│  ┌──────────────────────────────┐    │  │  Debate Strategy      │  │
│  │   Prompt Input Area          │    │  │  Debate Rounds        │  │
│  └──────────────────────────────┘    │  │  Temperature          │  │
│                                      │  │  Max Tokens           │  │
│  ┌──────────────────────────────┐    │  │  Max Cost             │  │
│  │   Pipeline Progress          │    │  │  Provenance Toggle    │  │
│  │   (streaming, animated)      │    │  │  Sandbox Toggle       │  │
│  └──────────────────────────────┘    │  │  Tone Selector        │  │
│                                      │  └───────────────────────┘  │
│  ┌──────────────────────────────┐    │                             │
│  │   Results Panel              │    │                             │
│  │   (final answer, metrics)    │    │                             │
│  └──────────────────────────────┘    │                             │
│                                      │                             │
│  ┌──────────────────────────────┐    │                             │
│  │   Per-Model Comparison       │    │                             │
│  └──────────────────────────────┘    │                             │
│                                      │                             │
│  ┌──────────────────────────────┐    │                             │
│  │   Debate Timeline            │    │                             │
│  └──────────────────────────────┘    │                             │
│                                      │                             │
└──────────────────────────────────────┴─────────────────────────────┘
```

#### 6.2.1 Task Type Selector

- **Horizontal pill/chip group** — one for each `TaskType`
- Each pill has an **icon** (from Lucide) + label:
  - `explanation` → `MessageSquare` icon, "Explanation"
  - `code` → `Code2` icon, "Code"
  - `summarization` → `FileText` icon, "Summary"
  - `image` → `Image` icon, "Image"
  - `multi` → `Layers` icon, "Multi-Modal"
- Active state: Filled with brand gradient, white text, subtle shadow
- Inactive state: Ghost style, border, hover lift effect
- Animation: Selected pill has a smooth scale+color transition (200ms spring)

#### 6.2.2 Prompt Input Area

- **Multi-line textarea** with auto-grow (min 3 rows, max 12 rows)
- Placeholder text: *"Ask anything — your prompt will be sent to multiple AI models simultaneously for debate and synthesis..."*
- **Character counter** in bottom-left (e.g., "247 / 50,000 characters")
- **Bottom toolbar** (inside the input card, below the textarea):
  - Left: File upload button (paperclip icon) — triggers document upload via `/api/v1/documents/upload`, shows uploaded docs as removable chips
  - Left: Tone selector dropdown (if no tone set, shows "Auto tone"; options: "Formal", "Casual", "Technical", "Creative", "Academic")
  - Right: **Cancel** button (appears only while pipeline is running, red outline)
  - Right: **Run Pipeline** button — primary CTA, brand gradient background, bold, with a play/send icon
    - Loading state: Replaced with animated "Processing..." text with spinning icon
    - Disabled state: Grayed out when prompt is empty or pipeline is running
- **Keyboard shortcut**: `Ctrl+Enter` (or `Cmd+Enter` on Mac) to submit; `Shift+Enter` for new line
- Show keyboard shortcut hint near the Run button: "⌘↵ to run"
- Card style: Elevated card with subtle border, 12px border-radius, inner glow on focus

#### 6.2.3 Pipeline Progress (Streaming Visualization) — THE HERO COMPONENT

This is the most visually impressive component. It should feel like watching an AI mission control.

**Layout: Horizontal pipeline stepper + vertical model cards grid**

**Pipeline Steps (horizontal, connected by animated lines):**

```
[1. Retrieve] ──→ [2. Query Models] ──→ [3. Debate] ──→ [4. Adjudicate] ──→ [5. Done]
```

Each step node:
- **Pending**: Dim circle with step number, dashed connecting line
- **Active**: Pulsing ring animation, glowing brand-color circle, solid connecting line with flowing particle/dot animation along the line (like data flowing through a neural pathway)
- **Complete**: Solid green circle with animated checkmark, detail text below (e.g., "8 chunks found" for retrieval, "3/3 complete" for models)
- **Error**: Red circle with X icon

**Connecting lines** between steps:
- Use SVG path elements with an animated gradient stroke that "flows" from left to right as the pipeline progresses
- The active segment should have a glowing pulse effect

**Model Progress Cards (grid below the stepper, 3 columns on desktop, 2 on tablet, 1 on mobile):**

Each card represents one LLM being queried:

- **Card header**: Provider icon/logo (color-coded dot using provider brand color) + model display name + status badge
- **Status badge states**:
  - `pending`: Gray pill, "Waiting"
  - `running`: Blue pill with pulse animation, "Querying..."
  - `complete`: Green pill, "✓ Done"
  - `error`: Red pill, "Failed"
- **Running state animation**: 
  - Shimmer/skeleton loading effect on the card body
  - A horizontal progress bar with indeterminate animation (the `animate-progress-bar` keyframe)
  - Subtle border glow in the provider's brand color
- **Complete state content**:
  - Answer preview (first 2 lines, truncated with ellipsis)
  - Confidence score displayed as a **circular progress ring** (mini, 32×32px) with percentage in center
  - Bottom row: token count, cost in USD, latency in ms — displayed as small stat chips
- **Error state**: Red tinted background, error message text

**Overall Progress Component Features:**
- Elapsed time counter in the header (e.g., "Running... 4.2s")
- Estimated cost so far (summing completed model costs)
- Smooth entry animations: cards stagger-animate in from bottom with 50ms delay between each

#### 6.2.4 Results Panel (Final Answer Display)

Appears with a slide-up + fade-in animation after the pipeline completes.

**Structure:**
1. **Status Banner** — Full-width bar at top:
   - `completed`: Green gradient left border, "✓ Pipeline Complete" with request ID
   - `failed`: Red gradient left border, "✗ Pipeline Failed"
   - `partial`: Amber gradient left border, "⚠ Partial Results"

2. **Final Answer Card** — The primary output:
   - Large, prominent card with generous padding
   - **Markdown rendering** of the final answer (support headings, bold, italic, lists, code blocks, tables)
   - For code blocks: Syntax-highlighted with a copy-to-clipboard button (top-right of code block)
   - Copy button for the entire answer (top-right of card)
   - If `executable_code` is present in the adjudicator output, show it in a special "Executable Code" section with distinct styling and a "Copy Code" button

3. **Provenance Trail** — Below the final answer:
   - Horizontal chain of linked badges showing which model contributed what
   - Each badge: `[Model Icon] Model Name: "contribution text"`
   - Connected by small arrow icons (→) to show the synthesis flow
   - Visually: Use a subtle gradient background strip, tags/chips style

4. **Adjudicator Reasoning** — Collapsible section:
   - Toggle button: "Show adjudicator reasoning ▼"
   - Expanded: Renders the `adjudicator_reasoning` text in a styled quote block with a left border accent

5. **Metrics Dashboard Strip** — Horizontal row of metric cards:
   - **Total Tokens**: Number with icon (Zap icon)
   - **Total Cost**: Dollar amount with icon (DollarSign icon)
   - **Latency**: Milliseconds with icon (Clock icon)
   - **Models Used**: Count with icon (Cpu icon)
   - **Debate Rounds**: Count with icon (MessageCircle icon)
   - Each metric card: Icon + label (tiny) + value (large, bold) + optional trend indicator
   - Card style: Subtle background, small border-radius, evenly spaced in a flex row

#### 6.2.5 Per-Model Comparison View

An expandable/collapsible section showing individual model outputs side-by-side.

**Layout Options (let user toggle between):**
- **Grid View**: Cards in a 3-column grid (or fewer depending on models used)
- **Table View**: Tabular comparison with models as columns

**Each Model Card Contains:**
- **Header**: Provider color bar (4px top border in provider brand color) + model name + provider badge
- **Confidence Meter**: Horizontal bar chart or radial gauge showing 0–100% confidence
- **Answer Text**: Full answer with markdown support, scrollable if long (max-height with fade-out gradient at bottom)
- **Rationale**: Numbered bullet list
- **Provenance Sources**: Chips/tags listing referenced documents
- **Code Output**: If `executable_code` is present, render in a syntax-highlighted code block
- **Stats Footer**: Token count | Cost | Latency — in a subtle footer bar
- **Visual ranking**: If adjudicator picks one model's answer as primary, highlight that card with a gold border and "★ Primary" badge

#### 6.2.6 Debate Timeline

A visually rich **vertical timeline** showing the debate progression.

**Structure:**
- Grouped by **round number** (e.g., "Round 1", "Round 2")
- Each round has a header with round number and participant models
- Within each round, **debate entries** are shown as timeline nodes:
  - **Timeline node dot**: Colored by provider brand color, positioned on a vertical line
  - **Entry card** (branching off the timeline):
    - **Model name** + provider-colored badge
    - **Rebuttal Points**: Numbered list of disagreements/critiques
    - **"Changed Answer" indicator**: If `changed_answer` is true, show an amber/orange badge "⟳ Revised Answer" and render the revised answer in a highlighted box
    - If answer was NOT changed: Green badge "✓ Maintained Position"
  - Connect entries with animated vertical line segments

**Visual Effects:**
- Timeline line: Gradient from top to bottom (blue → purple → green as rounds progress)
- Entry cards alternate left/right positioning on desktop for visual interest (or stack vertically on mobile)
- Stagger-animate timeline entries on scroll-into-view

#### 6.2.7 Settings Sidebar

**Container**: Fixed-width (320px) right sidebar, collapsible with a smooth slide animation. Sticky positioning so it stays visible while scrolling the main content.

**Toggle button**: In the nav bar, "⚙ Settings" — toggles sidebar visibility with a slide-from-right animation.

**Sections (vertically stacked with dividers):**

1. **API Keys Section**:
   - Header: "API Keys" + lock icon
   - Subtitle: "Your keys are sent per-request and never stored on our servers."
   - Three input groups (OpenAI, Gemini, Claude):
     - Provider logo/icon + provider name
     - Password input field with Show/Hide toggle button
     - Clear button (X icon) when a key is entered
     - "Connected" green badge when a key is present
     - Placeholder hints: "sk-...", "AIza...", "sk-ant-..."
   - **Security reassurance**: Small shield icon + "Keys are transmitted encrypted and never persisted"

2. **Model Selection**:
   - Header: "Models" + info tooltip ("Select which AI models to query in parallel")
   - Grouped by provider with provider header (colored dot + name):
     - **OpenAI**: GPT-4o, GPT-4o Mini, GPT-4 Turbo
     - **Google**: Gemini 1.5 Pro, Gemini 1.5 Flash, Gemini 2.0 Flash
     - **Anthropic**: Claude Sonnet 4, Claude 3 Haiku, Claude 3 Opus
   - Each model: Checkbox + name + relative cost indicator ($ to $$$$)
   - Show a **warning** if no models are selected
   - Show an **info note** if a model's provider key is not configured
   - "Select All" / "Deselect All" text buttons

3. **Debate Configuration**:
   - **Strategy selector**: Segmented control or radio group with descriptions:
     - "Parallel Adjudicate" — *"Models answer independently, adjudicator synthesizes"* (default)
     - "Round Robin" — *"Sequential rebuttals, each reacting to the previous"*
     - "Pairwise" — *"Every model debates every other model (exhaustive)"*
     - "Weighted Ensemble" — *"No debate, confidence-weighted synthesis"*
   - **Rounds slider**: 0–3, styled custom range slider with tick marks
     - Label showing current value: "0 rounds (no debate)" / "1 round" / "2 rounds" / "3 rounds (maximum)"
     - Visual hint: Show estimated number of API calls based on (models × (1 + rounds))

4. **Generation Parameters**:
   - **Temperature**: Custom styled range slider (0.0–2.0, step 0.1)
     - Left label: "Precise (0)"
     - Right label: "Creative (2)"
     - Current value displayed above the thumb
     - Helpful description: color-coded zones (blue=precise, neutral=balanced, red=creative)
   - **Max Tokens**: Number input with +/- stepper buttons (100–32,000, step 100)
     - Show approximate output length hint (e.g., "≈ 375 words")
   - **Max Cost (USD)**: Number input with dollar sign prefix ($0.10–$100.00, step $0.50)
     - Show cost estimation based on selected models and rounds

5. **Advanced Options**:
   - **Include Provenance**: Toggle switch with description "Track which sources contributed to each claim"
   - **Run in Sandbox**: Toggle switch with description "Execute generated code in an isolated Docker container" + warning icon "Requires Docker"
   - **Tone**: Text input or dropdown (Formal / Casual / Technical / Creative / Academic / Custom)

**Sidebar Footer:**
- "Reset to Defaults" text button
- Estimated API calls count: "This configuration will make ~9 API calls"
- Estimated cost range: "Est. $0.02–$0.15 per run"

### 6.3 Dashboard Page (`/dashboard`)

**Layout**: Full-width page with two tab views: **Overview** and **History**.

#### 6.3.1 Tab Navigation
- Styled as a **segmented control** (pill-shaped toggle) at the top of the page
- Smooth indicator slide animation when switching tabs

#### 6.3.2 Overview Tab

**Row 1: KPI Cards (5 cards in a horizontal row)**

| Metric | Icon | Value Format | Accent Color |
|---|---|---|---|
| Total Requests | `Activity` | `1,234` | Blue |
| Total Cost | `DollarSign` | `$12.45` | Green |
| Total Tokens | `Zap` | `1,234,567` | Purple |
| Avg Latency | `Clock` | `2,340ms` | Amber |
| Success Rate | `CheckCircle` | `98.5%` | Emerald |

Each card:
- Subtle gradient background tinting in the accent color (very low opacity, 5%)
- Icon in accent color
- Label: Small, uppercase, tracking-wider, muted color
- Value: Large (2xl/3xl), bold, primary text color
- Optional: Sparkline mini-chart below the value showing trend over last 30 requests

**Row 2: Two-column visualization section**

**Left: Model Usage Distribution**
- Custom-built **horizontal bar chart** (no chart library)
- Each bar: Provider-colored, showing usage count
- Bars sorted by usage descending
- Labels on left, values on right
- Smooth width animation on mount

**Right: Task Type Distribution**
- Custom-built **donut/ring chart** or horizontal bars
- Color-coded by task type:
  - explanation: Green
  - code: Purple
  - summarization: Amber
  - image: Pink
  - multi: Blue
- Legend below with counts
- Smooth animation on mount

**Row 3: Cost Over Time**
- Custom **area chart** or **line chart** (built with SVG)
- X-axis: timestamps of recent requests
- Y-axis: cost in USD
- Gradient fill under the line
- Hover tooltip showing exact values
- Smooth path animation on mount

#### 6.3.3 History Tab

**Filterable, searchable list of past pipeline requests.**

**Controls:**
- Search bar to filter by prompt text
- Filter dropdowns: Task type, Status, Date range
- Sort: Newest first (default), Cost, Latency

**Each History Item (expandable row/card):**

**Collapsed state:**
- **Status dot** (green=completed, red=failed, amber=partial)
- **Prompt preview** (truncated, first ~100 chars)
- **Metadata chips**: Task type, model count, debate rounds
- **Stats**: Token count, cost, latency — right-aligned
- **Timestamp**: Relative time (e.g., "2 hours ago") with tooltip showing exact datetime
- **Expand indicator**: Chevron icon

**Expanded state (slide-down animation):**
- **Full prompt text** (wrapped)
- **Detail grid**: Status, Task Type, Strategy, Debate Rounds Executed, Models Used (as chips)
- **Answer preview**: First 200 chars of the final answer
- **Request ID**: Monospace, with copy button
- **Action button**: "View Full Results" (could link to a detail page or modal)

**Empty state:**
- Centered illustration or icon
- "No requests yet" heading
- "Run your first pipeline query to see results here." description
- CTA button: "Go to Pipeline →"

---

## 7. COMPONENT DESIGN SPECIFICATIONS

### 7.1 Design Tokens

```css
/* Color Palette — Dark Mode (primary) */
--bg-primary: #0F172A;        /* slate-900 */
--bg-secondary: #1E293B;      /* slate-800 */
--bg-tertiary: #334155;       /* slate-700 */
--bg-surface: #1E293B;        /* cards, panels */
--bg-elevated: #27303F;       /* elevated cards */

--text-primary: #F8FAFC;      /* slate-50 */
--text-secondary: #CBD5E1;    /* slate-300 */
--text-muted: #64748B;        /* slate-500 */
--text-dim: #475569;          /* slate-600 */

--border-primary: rgba(255, 255, 255, 0.06);
--border-hover: rgba(255, 255, 255, 0.1);
--border-active: rgba(255, 255, 255, 0.15);

--brand-gradient: linear-gradient(135deg, #3B82F6, #8B5CF6, #EC4899);
--brand-blue: #3B82F6;
--brand-purple: #8B5CF6;
--brand-pink: #EC4899;

/* Provider Colors */
--openai-color: #10A37F;
--gemini-color: #4285F4;
--claude-color: #D97757;

/* Status Colors */
--success: #22C55E;
--warning: #F59E0B;
--error: #EF4444;
--info: #3B82F6;

/* Shadows */
--shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
--shadow-md: 0 4px 6px rgba(0, 0, 0, 0.3);
--shadow-lg: 0 10px 15px rgba(0, 0, 0, 0.4);
--shadow-glow-blue: 0 0 20px rgba(59, 130, 246, 0.15);
--shadow-glow-purple: 0 0 20px rgba(139, 92, 246, 0.15);

/* Light Mode Overrides */
--bg-primary-light: #F8FAFC;
--bg-secondary-light: #FFFFFF;
--text-primary-light: #0F172A;
--border-primary-light: rgba(0, 0, 0, 0.08);
```

### 7.2 Typography

```css
/* Font Stack */
font-family: 'Inter', system-ui, -apple-system, sans-serif;
/* Consider loading Inter from Google Fonts or next/font */

/* Scale */
--text-xs: 0.75rem;      /* 12px — metadata, timestamps */
--text-sm: 0.875rem;     /* 14px — body text, descriptions */
--text-base: 1rem;       /* 16px — primary content */
--text-lg: 1.125rem;     /* 18px — section headers */
--text-xl: 1.25rem;      /* 20px — page titles */
--text-2xl: 1.5rem;      /* 24px — metric values */
--text-3xl: 1.875rem;    /* 30px — hero numbers */

/* Weights */
--font-normal: 400;
--font-medium: 500;
--font-semibold: 600;
--font-bold: 700;

/* Monospace (for code, request IDs, API keys) */
font-family: 'JetBrains Mono', 'Fira Code', monospace;
```

### 7.3 Spacing & Sizing

```css
/* Border Radius */
--radius-sm: 6px;        /* Small elements: badges, chips */
--radius-md: 8px;        /* Buttons, inputs */
--radius-lg: 12px;       /* Cards, panels */
--radius-xl: 16px;       /* Modal, dialog */
--radius-full: 9999px;   /* Pills, circular elements */

/* Common spacing */
/* Use Tailwind's spacing scale (4px base): p-1 (4px), p-2 (8px), p-3 (12px), p-4 (16px), p-5 (20px), p-6 (24px) */
```

### 7.4 Animation Specifications

| Animation | Duration | Easing | Usage |
|---|---|---|---|
| Fade in | 200ms | ease-out | New elements appearing |
| Slide up | 300ms | cubic-bezier(0.16, 1, 0.3, 1) | Results panel, modals |
| Slide right | 250ms | ease-in-out | Settings sidebar |
| Scale pop | 150ms | spring(1, 0.8) | Button press, chip selection |
| Pulse glow | 2000ms | ease-in-out, infinite | Active pipeline step |
| Progress shimmer | 1500ms | ease-in-out, infinite | Loading skeletons |
| Stagger children | 50ms delay per child | ease-out | List/grid items appearing |
| Number count-up | 400ms | ease-out | Metric values on load |
| Path draw | 500ms | ease-out | SVG pipeline connecting lines |
| Particle flow | 2000ms | linear, infinite | Data flowing along pipeline lines |
| Checkmark draw | 300ms | ease-out | Step completion checkmark |

### 7.5 Component Library Requirements

Build these **custom, reusable components** from scratch:

| Component | Props | Notes |
|---|---|---|
| `Button` | variant: "primary" / "secondary" / "ghost" / "danger", size, loading, disabled, icon | Brand gradient for primary |
| `Card` | padding, hover, glow, borderColor | Glass morphism variant |
| `Badge` | variant: "success" / "warning" / "error" / "info" / "neutral", size | Animated optional pulse |
| `Input` | type, label, placeholder, error, icon | Floating label animation |
| `Slider` | min, max, step, value, label, ticks | Custom styled thumb + track |
| `Toggle` | checked, label, description | Smooth slide animation |
| `Tooltip` | content, position, delay | Appear with fade+scale |
| `Dropdown` | options, value, placeholder, searchable | Animated open/close |
| `Chip` / `Tag` | label, removable, color, size | Provider-colored variants |
| `Skeleton` | width, height, rounded | Shimmer animation |
| `ProgressRing` | value (0-100), size, strokeWidth, color | SVG circular progress |
| `ProgressBar` | value (0-100), indeterminate, color | Width animation |
| `Tabs` | items, activeTab, onChange | Smooth indicator slide |
| `Accordion` | title, children, defaultOpen | Height animation |
| `CodeBlock` | code, language, copyable | Syntax highlighting + copy |
| `MarkdownRenderer` | content | Styled prose rendering |
| `EmptyState` | icon, title, description, action | Centered layout |
| `StatusDot` | status: "online" / "offline" / "warning" | Animated pulse for online |

---

## 8. INTERACTION FLOWS

### 8.1 First-Time User Flow

1. User lands on `/` — sees the clean pipeline page with empty state
2. **API Key Warning** banner appears below the prompt input: "No API keys configured. Add at least one API key in Settings to get started."
3. Settings sidebar is **open by default** on first visit (detect via `localStorage`)
4. User enters API key(s) → "Connected" badge appears → warning banner disappears
5. User selects models (defaults are pre-selected if corresponding keys are present)
6. User types a prompt and hits "Run Pipeline"

### 8.2 Pipeline Execution Flow

1. User clicks "Run Pipeline" → button changes to "Processing..." with spinner
2. **Pipeline Progress** component slides in below the prompt input
3. WebSocket connects → `pipeline_start` event → stepper shows step 1 active
4. `retrieval_start` → retrieval step pulses → `retrieval_complete` → step 1 ✓, shows "8 chunks found"
5. `model_start` events per model → model cards appear with "running" state, shimmer animation
6. `model_complete` events → individual cards flip to complete with answer preview + stats
7. If debate_rounds > 0: `debate_round_start` → step 3 activates → `debate_round_complete` 
8. `adjudication_start` → step 4 activates → `adjudication_complete`
9. `pipeline_complete` → all steps ✓ → Progress component shows "Complete" 
10. **Results Panel** slides up with the final answer
11. **Per-Model Comparison** fades in below
12. **Debate Timeline** fades in (if debate was enabled)
13. Scroll automatically to results with smooth scroll behavior

### 8.3 Error Handling Flow

1. **WebSocket connection fails** → Automatically falls back to REST API (`POST /multi-rag`) → show subtle toast: "Streaming unavailable, using standard mode"
2. **Individual model fails** → That model's card shows error state; pipeline continues with remaining models
3. **All models fail** → Pipeline shows error state, error banner with message
4. **Rate limited (429)** → Show specific rate limit error with retry countdown timer
5. **Network error** → Show offline indicator, retry button
6. **API key invalid** → Show which provider failed, link to Settings

### 8.4 Document Upload Flow

1. User clicks paperclip icon in prompt toolbar
2. File picker opens (accept: `.pdf, .docx, .txt, .md`)
3. File selected → Progress indicator appears showing upload + indexing progress
4. Upload completes → Chip appears below the prompt input: "[📄 filename.pdf] 24 chunks • ✕"
5. User can remove the document reference by clicking ✕
6. Document IDs are automatically included in `context_docs` when pipeline runs

---

## 9. RESPONSIVE DESIGN BREAKPOINTS

| Breakpoint | Width | Layout Changes |
|---|---|---|
| Desktop XL | ≥1440px | Full layout, 3-column model grid, sidebar visible |
| Desktop | ≥1024px | Full layout, 2-3 column model grid |
| Tablet | ≥768px | Sidebar becomes overlay/drawer (hidden by default), 2-column model grid |
| Mobile | <768px | Single column everything, sidebar is full-screen modal, pipeline stepper becomes vertical, model cards stack |

---

## 10. ACCESSIBILITY REQUIREMENTS

- All interactive elements must be keyboard-navigable (proper tab order)
- Focus indicators: Custom focus ring (2px brand gradient outline with 2px offset)
- ARIA labels on all icon-only buttons
- `role="status"` and `aria-live="polite"` on pipeline progress updates
- Color contrast: Meet WCAG 2.1 AA minimum (4.5:1 for body text, 3:1 for large text)
- Reduced motion: Respect `prefers-reduced-motion` media query — disable animations, show static states
- Screen reader announcements for pipeline state changes
- All form inputs have associated labels (visible or `sr-only`)

---

## 11. STATE MANAGEMENT

- Use **React `useState` and `useCallback`** for all local state (no Redux, Zustand, or Jotai)
- **WebSocket state** managed in `useStreamingPipeline` hook (already exists — refine it)
- **API key storage**: `useState` only — never persist to `localStorage` for security (keys are ephemeral per session)
- **Settings persistence**: Save non-sensitive settings (selected models, debate rounds, temperature, etc.) to `localStorage` so they persist between sessions
- **Theme**: Use `prefers-color-scheme` media query + manual toggle stored in `localStorage`
- **Dashboard data**: Fetch on mount with `useEffect`, no SWR/React Query needed for MVP

---

## 12. PERFORMANCE REQUIREMENTS

- **First Contentful Paint**: < 1.5s
- **Largest Contentful Paint**: < 2.5s
- **Cumulative Layout Shift**: < 0.1
- Use `next/font` for font loading optimization
- Lazy-load the Dashboard page components (they're only needed on `/dashboard`)
- Use `React.memo` on ResultsPanel, DebateTimeline, and Per-Model cards to prevent unnecessary re-renders during streaming
- WebSocket message processing should be efficient — batch state updates where possible

---

## 13. FILE STRUCTURE

```
frontend/src/
├── app/
│   ├── layout.tsx                    # Root layout with nav, theme provider
│   ├── page.tsx                      # Pipeline page (main)
│   ├── globals.css                   # Tailwind directives, CSS custom properties, animations
│   ├── dashboard/
│   │   └── page.tsx                  # Dashboard page
│   └── api/
│       └── multi-rag/                # (Next.js API route proxy if needed)
├── components/
│   ├── ui/                           # Reusable UI primitives
│   │   ├── Button.tsx
│   │   ├── Card.tsx
│   │   ├── Badge.tsx
│   │   ├── Input.tsx
│   │   ├── Slider.tsx
│   │   ├── Toggle.tsx
│   │   ├── Tooltip.tsx
│   │   ├── Dropdown.tsx
│   │   ├── Chip.tsx
│   │   ├── Skeleton.tsx
│   │   ├── ProgressRing.tsx
│   │   ├── ProgressBar.tsx
│   │   ├── Tabs.tsx
│   │   ├── Accordion.tsx
│   │   ├── CodeBlock.tsx
│   │   ├── MarkdownRenderer.tsx
│   │   ├── EmptyState.tsx
│   │   └── StatusDot.tsx
│   ├── layout/
│   │   ├── Navbar.tsx
│   │   ├── Sidebar.tsx
│   │   └── ThemeToggle.tsx
│   ├── pipeline/
│   │   ├── TaskTypeSelector.tsx
│   │   ├── PromptInput.tsx
│   │   ├── PipelineProgress.tsx       # The hero streaming component
│   │   ├── PipelineStepper.tsx        # Horizontal step indicators
│   │   └── ModelCard.tsx              # Individual model progress/result card
│   ├── results/
│   │   ├── ResultsPanel.tsx           # Final answer + provenance + reasoning
│   │   ├── MetricsStrip.tsx           # Horizontal metrics row
│   │   ├── ModelComparison.tsx        # Side-by-side model outputs
│   │   └── ProvenanceChain.tsx        # Provenance visualization
│   ├── debate/
│   │   ├── DebateTimeline.tsx         # Full debate visualization
│   │   └── DebateEntry.tsx            # Individual debate entry card
│   ├── settings/
│   │   ├── SettingsPanel.tsx          # Full settings sidebar
│   │   ├── ApiKeySection.tsx          # API key inputs
│   │   ├── ModelSelector.tsx          # Model checkboxes grouped by provider
│   │   ├── DebateConfig.tsx           # Strategy + rounds configuration
│   │   └── GenerationParams.tsx       # Temperature, tokens, cost sliders
│   └── dashboard/
│       ├── KpiCards.tsx               # Overview stat cards
│       ├── ModelUsageChart.tsx        # Custom bar chart
│       ├── TaskDistributionChart.tsx  # Custom donut/bar chart
│       ├── CostTimelineChart.tsx      # Custom line/area chart
│       ├── HistoryList.tsx            # Request history with expandable rows
│       └── HistoryItem.tsx            # Individual history row
├── hooks/
│   ├── useStreamingPipeline.ts        # WebSocket streaming hook (refine existing)
│   ├── useMultiRAG.ts                 # REST API fallback hook (existing)
│   ├── useTheme.ts                    # Theme management hook
│   ├── useHealthCheck.ts              # API health polling hook
│   └── useLocalStorage.ts            # Generic localStorage hook for settings persistence
├── lib/
│   ├── api.ts                         # API client functions (existing)
│   ├── utils.ts                       # cn() helper (existing)
│   ├── constants.ts                   # Available models, providers, defaults
│   └── formatters.ts                  # Number/currency/date formatting helpers
└── types/
    └── api.ts                         # TypeScript types (existing, complete)
```

---

## 14. KEY DESIGN PRINCIPLES

1. **Progressive Disclosure**: Show the essential prompt + run button immediately. Advanced settings are in the sidebar. Per-model details are expandable. Adjudicator reasoning is toggleable.

2. **Real-time Feedback**: Every user action should have immediate visual feedback. The streaming pipeline progress is the hero interaction — make it mesmerizing.

3. **Data Density Without Clutter**: Surface metrics, costs, tokens, latencies, confidence scores — but organize them hierarchically. Primary metrics in large text, secondary in small chips, tertiary in expandable sections.

4. **Provider Identity**: Each LLM provider (OpenAI, Gemini, Claude) should be instantly recognizable by color coding throughout the entire interface — model cards, debate entries, provenance tags, history items, charts.

5. **Smooth Transitions**: Every appearance, disappearance, expansion, and collapse should be animated. No content should "pop" into existence.

6. **Error Resilience**: The UI should gracefully handle partial failures. If one model fails, the rest continue. If WebSocket fails, REST takes over. The user always gets the best possible result.

7. **Copy-First**: Any output text (final answer, per-model answers, code blocks, request IDs) should be easily copyable with a single click.

---

## 15. WHAT NOT TO DO

- **Do NOT modify or create any backend code**. The backend API is complete and immutable.
- **Do NOT use a component library** (shadcn/ui, Radix, Chakra, MUI) — build custom components for full design control and cohesive aesthetics.
- **Do NOT use a charting library** (Recharts, Chart.js, D3) — build custom SVG/CSS visualizations.
- **Do NOT add additional npm dependencies** beyond what's already in `package.json` unless absolutely essential (Framer Motion is acceptable if needed for complex animations).
- **Do NOT add server-side rendering complexity** — all pages should be `"use client"` with client-side data fetching.
- **Do NOT create authentication/login pages yet** — they are marked as future scope.
- **Do NOT persist API keys to localStorage or cookies** — keep them in React state only.
- **Do NOT break the existing API proxy** — the Next.js rewrite from `/api/v1/*` to `http://localhost:8000/api/v1/*` must remain.

---

## 16. DELIVERABLE CHECKLIST

When complete, the frontend should have:

- [ ] Polished, award-worthy visual design with consistent design tokens
- [ ] Working Pipeline page with prompt input, settings, streaming progress, and results
- [ ] Working Dashboard page with analytics overview and request history
- [ ] Real-time WebSocket streaming with graceful REST fallback
- [ ] Per-model comparison view with expandable detail cards
- [ ] Debate timeline visualization with round grouping
- [ ] Provenance chain display
- [ ] Settings sidebar with all configuration options documented in this prompt
- [ ] Document upload via the prompt toolbar
- [ ] Dark mode (default) and light mode with toggle
- [ ] API health status indicator
- [ ] Responsive design across all breakpoints
- [ ] Accessibility compliance (keyboard nav, ARIA, focus indicators)
- [ ] All custom UI components listed in §7.5
- [ ] Smooth animations throughout (§7.4 specification)
- [ ] CSS custom properties and Tailwind configuration for all design tokens
- [ ] No orphaned/unused components from the previous implementation

---

*This prompt contains everything needed to build the complete frontend. Concentrate exclusively on frontend code — the backend is stable and fully operational. Build something extraordinary.*
