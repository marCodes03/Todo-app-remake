# Aether Design System Specification: Bento Grid & Soft UI Evolution

> **Design Style**: Bento Box Grid & Soft UI Evolution  
> **Reference Standards**: [Bento Box Grid](https://www.uistyleguide.com/style/bento-box-grid) · [Soft UI Evolution](https://www.uistyleguide.com/style/soft-ui-evolution)  
> **Brand Foundations**: Aether Productivity Suite · Calm Pastel Foundations · Mindful Flow

---

## 1. Design System Philosophy & Core Pillars

The Aether Design System evolves away from 2020-era Neumorphism (which suffered from low contrast and puffy ambiguous borders) into **Bento Box Grid** architecture combined with modern **Soft UI Evolution**.

### The Core Pillars

1. **Bento Box Grid Layouts (Modular & Asymmetrical)**
   - Content is partitioned into modular, self-contained rectangular cards of varying proportions (`col-span-1`, `col-span-2`, `col-span-3`, `row-span-1`, `row-span-2`), inspired by Japanese bento boxes and modern Apple / Linear interfaces.
   - Clear visual hierarchy: hero metrics and primary focus timers occupy larger Bento cells, while secondary tools and metadata occupy compact modules.
   - Consistent, generous container gaps (`gap-4` to `gap-6`) and rounded container corners (`rounded-2xl` / `rounded-3xl`).

2. **Soft UI Evolution (Depth with Contrast-First Accessibility)**
   - Replaces decorative extruded shapes with **functional elevation levels** that communicate meaningful hierarchy.
   - **Contrast-First**: Adheres strictly to WCAG AA/AAA contrast ratios (minimum 4.5:1 for body text, 3:1 for interactive boundaries).
   - **Tactile Soft Surfaces**: Soft, multi-layered diffuse drop shadows paired with delicate translucent hairline borders (`border border-black/[0.04] dark:border-white/[0.08]`) that ensure every card boundary is crisp and immediately identifiable.

3. **Calm & Pastel Color System (Preserved Foundations)**
   - Built on warm, soothing neutral bases: Light Mode **Vapor Grey (`#E0F2F1`)** and Dark Mode **Midnight Nebula (`#191970`)**.
   - Accented by calming pastels: **Celeste Blue (`#B2EBF2`)**, **Flowing Mint (`#B2DFDB`)**, **Aether Green (`#C8E6C9`)**, and **Lunar Gold (`#DAA520`)**.

4. **Fluid Micro-Animations & Tactile States**
   - Bento cards gently elevate on hover (`hover:-translate-y-1 hover:shadow-soft-md transition-all duration-200`).
   - Interactive buttons have physical spring compression (`active:scale-[0.98]`).
   - Liquid transitions on progress dials and state switches without abrupt visual snapping.

5. **AI & Ambient Copilot Integration**
   - Conversational touchpoints and assistant surfaces live smoothly inside dedicated Bento cells or as a floating frosted glassmorphic drawer with ambient breathing states (`animate-pulse-slow`).

---

## 2. Color Palettes & Design Tokens

*(The brand color foundations remain fully intact, mapped into modern Soft UI surface and border tokens).*

### 2.1 Light Mode Palette (Vapor Grey Base)
Canvas Base: `Vapor Grey (#E0F2F1)`

| Token | CSS Variable | Hex Code | Purpose / Usage |
| :--- | :--- | :--- | :--- |
| **Canvas Base** | `--color-canvas` | `#E0F2F1` | Root page background canvas |
| **Bento Surface**| `--color-surface` | `#FFFFFF` (or `#F4FAF9`) | Crisp, soft bento card background |
| **Bento Inset** | `--color-surface-inset` | `#E7F5F4` | Inset search inputs, sub-containers |
| **Celeste Blue** | `--color-primary` | `#B2EBF2` | Primary focus accents, highlights, active rings |
| **Flowing Mint** | `--color-mint` | `#B2DFDB` | Focus session progress, active states |
| **Aether Green** | `--color-success` | `#C8E6C9` | Completed tasks, streak markers |
| **Halo Yellow** | `--color-warning` | `#FFF9C4` | Medium priority chips, caution notices |
| **Coral Red** | `--color-danger` | `#EF5350` | High priority badges, destructive actions |
| **Ancient Forest**| `--color-text-primary` | `#2F4F4F` | Headings, high-contrast primary text (WCAG AAA) |
| **Cosmic Dust** | `--color-text-muted` | `#555555` | Secondary text, timestamps, labels |
| **Bento Border** | `--color-border-card` | `rgba(47, 79, 79, 0.08)` | Crisp, delicate boundary outline |

### 2.2 Dark Mode Palette (Midnight Nebula Base)
Canvas Base: `Midnight Nebula (#191970)`

| Token | CSS Variable | Hex Code | Purpose / Usage |
| :--- | :--- | :--- | :--- |
| **Canvas Base** | `--color-canvas` | `#191970` | Root dark canvas background |
| **Bento Surface**| `--color-surface` | `#1F1F7A` (or `#1C1C63`) | Elevated dark bento card surface |
| **Bento Inset** | `--color-surface-inset` | `#141454` | Dark recessed inputs, inner card wells |
| **Sidebar Base**| `--color-sidebar` | `#2F4F4F` | Secondary navigation panels |
| **Abyssal Stream**| `--color-primary` | `#008080` | Primary dark accent, active glow borders |
| **Flowing Mint** | `--color-mint` | `#B2DFDB` | Mint highlights, timer countdown accents |
| **Lunar Gold** | `--color-gold` | `#DAA520` | High priority markers, focus badges |
| **Crimson Red** | `--color-danger` | `#D32F2F` | Alerts, destructive actions |
| **Vapor Tint** | `--color-text-primary` | `#E0F2F1` | Primary headings, readable high-contrast dark text |
| **Cosmic Muted**| `--color-text-muted` | `#9E9E9E` | Secondary descriptions, timestamps |
| **Bento Border** | `--color-border-card` | `rgba(255, 255, 255, 0.08)`| Subtle translucent card edge line |

---

## 3. Soft UI Evolution: Functional Elevation & Shadows

Unlike old Neumorphism (which simulated 3D extruded clay using hard-paired opposing dual shadows), **Soft UI Evolution** uses natural, layered diffuse shadows paired with crisp micro-borders. Shadows encode **elevation level**:

```
[ Level 0: Canvas Base ]       -> Background (#E0F2F1 / #191970)
[ Level 1: Bento Card Base ]   -> shadow-soft-sm + 1px border
[ Level 2: Elevated / Hover ]  -> shadow-soft-md + translateY(-2px)
[ Level 3: Floating / Modals ] -> shadow-soft-lg + backdrop-blur-md
```

### 3.1 Elevation Shadow Tokens

#### Light Mode
```css
/* Level 1 - Default Bento Card */
--shadow-soft-sm: 0 1px 3px rgba(47, 79, 79, 0.05), 0 4px 12px rgba(47, 79, 79, 0.04);

/* Level 2 - Hovered Card / Active Button */
--shadow-soft-md: 0 4px 6px rgba(47, 79, 79, 0.04), 0 10px 24px rgba(47, 79, 79, 0.08);

/* Level 3 - Modals, Drawers, Floating Triggers */
--shadow-soft-lg: 0 10px 15px rgba(47, 79, 79, 0.04), 0 20px 36px rgba(47, 79, 79, 0.12);

/* Inset - Inputs, Debossed Track Wells */
--shadow-soft-inset: inset 0 2px 4px rgba(47, 79, 79, 0.06);
```

#### Dark Mode
```css
/* Level 1 - Dark Bento Card */
--dark-shadow-soft-sm: 0 2px 4px rgba(0, 0, 0, 0.25), 0 6px 16px rgba(12, 12, 56, 0.4);

/* Level 2 - Dark Hovered Card */
--dark-shadow-soft-md: 0 4px 8px rgba(0, 0, 0, 0.3), 0 12px 28px rgba(12, 12, 56, 0.6);

/* Level 3 - Dark Floating Elements */
--dark-shadow-soft-lg: 0 12px 24px rgba(0, 0, 0, 0.4), 0 24px 48px rgba(8, 8, 42, 0.8);

/* Inset - Dark Input Wells */
--dark-shadow-soft-inset: inset 0 2px 4px rgba(0, 0, 0, 0.4);
```

---

## 4. Bento Box Grid Architecture & Layouts

Bento grids organize information into intuitive, glanceable modules.

### 4.1 Bento Grid Principles
- **Asymmetric Balance**: Mix of standard 1x1 cells, wide 2x1 cards, and hero 2x2 cells to avoid monotony while keeping strict grid alignment.
- **Card Autonomy**: Each Bento card is completely self-contained with its own visual hierarchy, title, action, and internal padding.
- **Rhythm & Gaps**: Standard `gap-4` (16px) on mobile/tablet and `gap-6` (24px) on desktop layouts.
- **Rounded Shells**: Outer Bento cards use `rounded-2xl` (16px) or `rounded-3xl` (24px).

### 4.2 Standard Productivity Bento Layouts

#### Dashboard / Analytics Bento Grid (Example)
```
+------------------------------------+------------------+
| Hero KPI: Total Pomodoros & Hours  | Active Streak    |
| (col-span-2, row-span-1)           | (col-span-1)     |
+------------------+-----------------+------------------+
| Weekly Activity  | Focus Dial      | Quick Task Add   |
| Bar Chart        | Mini-Timer      | / AI Copilot Chip|
| (col-span-1)     | (col-span-1)    | (col-span-1)     |
+------------------+-----------------+------------------+
```

#### Kanban Bento Architecture
- Each Kanban column (`TODO`, `IN_PROGRESS`, `DONE`) forms a tall Bento column (`rounded-2xl bg-surface/80 border border-card p-4 shadow-soft-sm`).
- Task cards inside the column act as nested sub-bento modules with rounded corners (`rounded-xl`), smooth hover elevation, and tag chips.

---

## 5. Typography Scale & Hierarchy

- **Primary Display**: **Geist Sans** (Clean, mathematical, modern architectural rhythm)
- **Primary Body**: **Inter** (Balanced, high legibility, neutral readability)
- **Monospace**: **Geist Mono** (Timers, countdown numbers, code blocks)

```
Scale Tokens:
- 4xl / 5xl (Display): 36px / 48px, Bold (700), tracking -0.04em  -> Hero KPIs & Pomodoro countdown
- 2xl (H1):           24px, Bold (700), tracking -0.03em        -> Page titles (Kanban, Analytics)
- xl (H2):            20px, SemiBold (600), tracking -0.02em    -> Bento card headers, column titles
- lg (H3):            18px, SemiBold (600), tracking -0.02em    -> Sub-headers, drawer sections
- base (Body):        14px, Regular (400), leading-relaxed     -> Task descriptions, note body
- sm (Body Muted):    12px, Medium (500)                        -> Timestamps, metadata labels
- xs (Badges / Tags): 10px, Bold (700), tracking +0.05em        -> Status tags, priority chips (uppercase)
```

---

## 6. Component Blueprints

### 6.1 Bento Card Container
- **Class**: `rounded-2xl bg-surface border border-card shadow-soft-sm hover:shadow-soft-md hover:-translate-y-0.5 transition-all duration-200 p-5 flex flex-col justify-between overflow-hidden relative`
- **Dark Mode**: `dark:bg-surface dark:border-white/10 dark:shadow-soft-sm dark:hover:shadow-soft-md`

### 6.2 Interactive Buttons
- **Primary Action Button**:
  - `px-4 py-2.5 rounded-xl bg-celeste dark:bg-abyssal text-ancientForest dark:text-white font-semibold shadow-soft-sm hover:shadow-soft-md hover:-translate-y-0.5 active:scale-[0.98] transition-all`
- **Secondary / Ghost Button**:
  - `px-3.5 py-2 rounded-xl bg-surface hover:bg-canvas border border-card text-textPrimary font-medium transition-all active:scale-[0.98]`
- **Floating AI Copilot Trigger**:
  - `w-14 h-14 rounded-full bg-surface dark:bg-surface border border-celeste/40 shadow-soft-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform ring-2 ring-celeste/30 animate-pulse-slow`

### 6.3 Form Inputs & Search Fields
- **Soft UI Recessed Input**:
  - `w-full px-4 py-3 rounded-xl bg-surfaceInset border border-card shadow-soft-inset text-textPrimary placeholder:text-textMuted/60 focus:outline-none focus:ring-2 focus:ring-celeste/60 focus:border-transparent transition-all`

### 6.4 Pomodoro Circular Visual Dial
- **Dial Card**: A dedicated hero Bento cell (`col-span-1` or `col-span-2`).
- **Progress Track**: Recessed circular track with `shadow-soft-inset` and pastel gradient SVG stroke (`from-mint to-celeste`).
- **Center Hub**: Elevated soft circular disc (`rounded-full bg-surface shadow-soft-md border border-card`) displaying digits in `Geist Mono` bold.

### 6.5 Floating Frosted Glass Drawers & Modals
- **Drawer**: `fixed top-0 right-0 h-full w-96 backdrop-blur-xl bg-canvas/85 border-l border-card shadow-soft-lg z-50 p-6 flex flex-col transition-all duration-300 ease-out`
- **Modal**: `max-w-lg w-full rounded-3xl backdrop-blur-2xl bg-surface/95 border border-card shadow-soft-lg p-6 sm:p-8 transition-all`

---

## 7. Motion & Animation Tokens

```css
/* Duration */
--duration-fast: 150ms;      /* Button presses, checkbox checks */
--duration-normal: 250ms;    /* Bento card hovers, tooltips */
--duration-slow: 350ms;      /* Drawer sliding, layout crossfades */

/* Easing */
--ease-soft: cubic-bezier(0.16, 1, 0.3, 1);  /* Smooth, refined deceleration curve */
--ease-fluid: cubic-bezier(0.4, 0.0, 0.2, 1);

/* Bento Lift */
.bento-hover {
  transition: transform 200ms var(--ease-soft), box-shadow 200ms var(--ease-soft);
}
.bento-hover:hover {
  transform: translateY(-2px);
}
```

---

## 8. Tailwind CSS Configuration Blueprint

The Angular app uses **Tailwind CSS v4 (CSS-first)**: there is no `tailwind.config.js`. PostCSS is wired through `frontend/.postcssrc.json` (`@tailwindcss/postcss`), and all tokens live in `frontend/src/styles.css`, which is the source of truth for exact values. The structure:

```css
@import "tailwindcss";

/* Dark variant follows the data-theme attribute set on <html> by ThemeService. */
@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

/* 1. Per-theme values as plain CSS variables */
html[data-theme="light"] {
  --canvas: #E0F2F1;  --surface: #FFFFFF;  --surface-inset: #F0F9F8;
  --primary: #2F4F4F; --text-muted: #555555;
  --border-card: rgba(47, 79, 79, 0.12);
  --shadow-sm: 0 1px 3px rgba(47, 79, 79, 0.05), 0 4px 12px rgba(47, 79, 79, 0.04);
  /* ...md, lg, inset, button and nav-active colors */
}
html[data-theme="dark"] {
  --canvas: #191970;  --surface: #202082;  --surface-inset: #141456;
  --primary: #E0F2F1; --text-muted: #B8BDD6;
  --border-card: rgba(255, 255, 255, 0.14);
  --shadow-sm: 0 2px 4px rgba(0, 0, 0, 0.35), 0 6px 16px rgba(10, 10, 48, 0.5);
  /* ... */
}

/* 2. Expose them as utilities (bg-canvas, text-primary, border-card, shadow-soft-sm, ...) */
@theme inline {
  --font-display: 'Geist', sans-serif;
  --font-sans: 'Inter', system-ui, sans-serif;
  --font-mono: 'Geist Mono', monospace;

  --color-canvas: var(--canvas);
  --color-surface: var(--surface);
  --color-surface-inset: var(--surface-inset);
  --color-primary: var(--primary);
  --color-muted: var(--text-muted);
  --color-card: var(--border-card);

  /* Brand constants */
  --color-celeste: #B2EBF2;      --color-mint: #B2DFDB;
  --color-aether-green: #C8E6C9; --color-halo-yellow: #FFF9C4;
  --color-alert-red: #EF5350;    --color-ancient-forest: #2F4F4F;
  --color-cosmic-dust: #555555;  --color-midnight-nebula: #191970;
  --color-abyssal: #008080;      --color-gold: #DAA520;

  --shadow-soft-sm: var(--shadow-sm);
  --shadow-soft-md: var(--shadow-md);
  --shadow-soft-lg: var(--shadow-lg);
  --shadow-soft-inset: var(--shadow-inset);
}
```

Notes: class names are kebab-case in the Angular build (`bg-ancient-forest`, `bg-aether-green`), unlike the prototype's camelCase helpers (`bg-ancientForest`). Shared component classes (`.bento-card`, `.btn-primary`, `.btn-ghost`, `.icon-btn`, `.field-input`) are defined in `@layer components` in the same file. The prototype keeps its own plain-CSS equivalents in `docs/design/prototype/styles.css`.

---

## 9. Accessibility (WCAG Compliance)

1. **Definite Boundaries**: Every Bento card has an explicit border (`border-card`), preventing the low-contrast edge blending that plagued early neumorphism.
2. **Text Contrast**: Primary body text (`#2F4F4F` on Light, `#E0F2F1` on Dark) provides > 7:1 contrast (WCAG AAA).
3. **Keyboard Focus**: Focus visible states use distinct Celeste rings (`focus-visible:ring-2 focus-visible:ring-celeste`).
