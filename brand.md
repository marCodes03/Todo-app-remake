# Aether Brand Identity & Design System Guide

> **Brand**: Aether Productivity Suite  
> **Philosophy**: Analog-tactile, calm, professional, high-performance, focused  
> **Design Language**: Bento Box Grid & Soft UI Evolution (with Frosted Glassmorphism)

---

## 1. Brand Philosophy & Personality

### Name Origin & Meaning
**Aether** (/ˈiː.θər/) represents the pure, ethereal air breathed by the gods, or the quintessence that fills the universe above the terrestrial sphere. In our application, Aether symbolizes mental clarity, weightlessness, and an uninterrupted, frictionless workspace where focus flows naturally.

### Core Brand Pillars
1. **Calm & Unobtrusive**: The UI recedes into the background. Tools are present when needed, invisible when not.
2. **Tactile & Analog**: Interfaces should feel physical and grounded. Buttons depress, cards elevate, shadows simulate real-world ambient lighting.
3. **High-Performance & Responsive**: Everything operates instantaneously (offline-first via IndexedDB with zero spinner lag).
4. **Mindful Productivity**: We prioritize deep, focused time-boxing (Pomodoro) and clarity over chaotic notifications and clutter.

---

## 2. Color System & Palettes

The Aether color system employs matching canvas backdrops and component backgrounds to support layered Soft UI elevation (diffuse shadows plus hairline borders).

### 2.1 Light Mode (Frosted Ice)
*Designed for bright daylight environments, clean focus, and airy minimalism.*

| Token Name | Hex Code | Purpose / Usage |
| :--- | :--- | :--- |
| **Vapor Grey (Canvas Base)** | `#E0F2F1` | Primary background canvas & Soft UI surface base |
| **Celeste Blue (Primary)** | `#B2EBF2` | Accent outlines, highlighted text, primary focus rings |
| **Flowing Mint (Focus Mint)** | `#B2DFDB` | Active states, progress fills, timer focus highlights |
| **Aether Green (Success)** | `#C8E6C9` | Task completed states, milestone indicators |
| **Halo Yellow (Warning)** | `#FFF9C4` | Medium priority chips, warning notices, focus highlights |
| **Coral Red (Alert / Error)** | `#EF5350` | High priority badges, destructive actions, stop timers |
| **Ancient Forest (Text Dark)** | `#2F4F4F` | Primary headings, readable text body |
| **Cosmic Dust (Text Muted)** | `#555555` | Secondary text, timestamps, labels |

### 2.2 Dark Mode (Abyssal Cosmic)
*Designed for late-night focus sessions, low eye strain, and deep immersion.*

| Token Name | Hex Code | Purpose / Usage |
| :--- | :--- | :--- |
| **Midnight Nebula (Canvas Base)**| `#191970` | Dark background canvas base & component background |
| **Ancient Forest (Sidebar Dark)**| `#2F4F4F` | Secondary navigation panels, sidebar surface accent |
| **Abyssal Stream (Primary)** | `#008080` | Active states, glow borders, neon highlights |
| **Flowing Mint (Text Light)** | `#B2DFDB` | Secondary text in dark mode, subtle highlights |
| **Lunar Halo (Warm Accent)** | `#DAA520` | High priority markers, focus badges, special rings |
| **Crimson Red (Alert Dark)** | `#D32F2F` | Overdue alerts, delete modals, destructive actions |
| **Vapor Tint (Text Primary)** | `#E0F2F1` | Primary headers and high-contrast dark mode text |
| **Cosmic Muted (Muted Dust)** | `#555555` | Borders, subtle separators, disabled indicators |

---

## 3. Soft UI Evolution: Elevation & Shadow Physics

Soft UI Evolution replaces double-sided extruded shadows with functional, multi-layered diffuse drop shadows that communicate clear elevation levels while preserving crisp, high-contrast borders.

### 3.1 Light Mode Shadows (Vapor Grey `#E0F2F1`)
- **Level 1 (Bento Card Base / Default Surface)**:
  ```css
  box-shadow: 0 1px 3px rgba(47, 79, 79, 0.05), 0 4px 12px rgba(47, 79, 79, 0.04);
  border: 1px solid rgba(47, 79, 79, 0.08);
  ```
- **Level 2 (Hover Elevation / Active Buttons)**:
  ```css
  transform: translateY(-2px);
  box-shadow: 0 4px 6px rgba(47, 79, 79, 0.04), 0 10px 24px rgba(47, 79, 79, 0.08);
  ```
- **Level 3 (Floating Sheets / Modals / AI Copilot Trigger)**:
  ```css
  box-shadow: 0 10px 15px rgba(47, 79, 79, 0.04), 0 20px 36px rgba(47, 79, 79, 0.12);
  ```
- **Inset Shadow (Debossed / Input Fields / Track Wells)**:
  ```css
  box-shadow: inset 0 2px 4px rgba(47, 79, 79, 0.06);
  background-color: #E7F5F4;
  ```

### 3.2 Dark Mode Shadows (Midnight Nebula `#191970`)
- **Level 1 (Dark Bento Card Base)**:
  ```css
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.25), 0 6px 16px rgba(12, 12, 56, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.08);
  ```
- **Level 2 (Dark Hover Elevation)**:
  ```css
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3), 0 12px 28px rgba(12, 12, 56, 0.6);
  ```
- **Level 3 (Dark Floating Panels / Modals)**:
  ```css
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.4), 0 24px 48px rgba(8, 8, 42, 0.8);
  ```
- **Inset Shadow (Dark Input Fields)**:
  ```css
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.4);
  background-color: #141454;
  ```

### 3.3 Glassmorphic Blends (Sheets & Overlays)
When layering drawers, floating modals, or toasts over dynamic content:
- **Card Backdrop Filter**: `backdrop-filter: blur(16px) saturate(120%);`
- **Drawer Sheet Backdrop**: `backdrop-filter: blur(20px);`
- **Modal Overlay Backdrop**: `backdrop-filter: blur(8px); background: rgba(0, 0, 0, 0.4);`

---

## 4. Typography Hierarchy

Aether pairs two modern typographic families: **Geist** for crisp, architectural headers, and **Inter** for legible, comfortable text reading.

| Element | Font Family | Weight | Size | Tracking / Line Height |
| :--- | :--- | :--- | :--- | :--- |
| **Display / Hero Numbers** | Geist | Bold (700) | `text-4xl` / `text-6xl` | `-0.04em` tracking |
| **Page Title (H1/H2)** | Geist | Bold (700) | `text-2xl` (`24px`) | `-0.03em` tracking |
| **Section Header (H3)** | Geist | SemiBold (600) | `text-lg` (`18px`) | `-0.02em` tracking |
| **Card Title / Action** | Inter | SemiBold (600) | `text-sm` (`14px`) | normal (`1.4`) |
| **Body Text / Notes** | Inter | Regular (400) | `text-sm` (`14px`) | `1.5` to `1.6` line height |
| **Metadata & Badges** | Geist | Bold (700) | `text-[10px]` | Uppercase, `+0.05em` spacing |

---

## 5. UI Spacing & Grid System

Consistent proportional rhythm enforces a clean, spacious layout:
- **Outer Page Padding**: `24px` to `32px` (`p-6` to `p-8` in Tailwind)
- **Column Gaps**: `24px` (`gap-6`)
- **Card Internal Padding**: `16px` to `24px` (`p-4` to `p-6`)
- **Card-to-Card Spacing**: `16px` (`space-y-4` / `gap-4`)
- **Corner Radii**:
  - Small pills & chips: `rounded-full` or `rounded-xl` (`12px`)
  - Cards & containers: `rounded-2xl` (`16px`) to `rounded-3xl` (`24px`)
  - Floating modals: `rounded-3xl` (`24px`)

---

## 6. Voice & Tone Guidelines

Aether communicates like a calm, highly capable executive assistant:
- **Concise & Direct**: "3 tasks completed today" rather than "Congratulations on completing your exciting tasks today!"
- **Encouraging without Gimmicks**: Celebrates focus and steady pacing without aggressive gamification or guilt-inducing streak alerts.
- **Transparent & Predictable**: Clear notifications on state changes ("Task restored back to Kanban board!"). Destructive actions are always accompanied by non-intrusive confirmation modals.
- **Zero Distraction**: Avoid high-frequency notification banners, intrusive sound effects, or unsolicited popups.

---

## 7. Iconography & Visual Motifs

- **Icons**: Clean geometric stroke icons (2px stroke weight, rounded caps, 24x24 viewBox) matching Lucide / Heroicons style.
- **Pomodoro Tomato**: Stylized minimal tomato with green foliage crown and vibrant red body.
- **Priority Identifiers**:
  - `HIGH`: Crimson / Coral Red (`#EF5350`)
  - `MEDIUM`: Lunar / Amber Gold (`#DAA520`)
  - `LOW`: Flowing Mint / Celeste (`#B2DFDB`)
