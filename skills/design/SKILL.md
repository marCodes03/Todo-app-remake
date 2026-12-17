---
name: aether-design
description: Soft UI layout, spacing, elevation shadow tokens, and component design patterns for Aether.
---

# Aether Soft UI Design Guidelines

This skill provides design layout specifications for the Soft UI interface of the Aether application (Bento grid, diffuse elevation shadows, hairline borders). Neumorphism (paired light/dark extrusion shadows) is not used.

## Core Layout Spacing
- **Outer Page Padding**: `24px` (`p-6` in Tailwind)
- **Column Gaps (Kanban Board)**: `20px` (`gap-5` in Tailwind)
- **Card Internal Padding**: `16px` (`p-4` in Tailwind)
- **Card-to-Card Spacing**: `16px` (`mb-4` in Tailwind)

## Soft UI Shadow Tokens
Shadows encode elevation and are paired with a 1px hairline border (`border-card`). Never use opposing dual-tone shadows.
Use the `shadow-soft-sm/md/lg/inset` classes; exact values for light and dark mode live in `docs/design/design-system.md` section 3.1.

- **Level 1 (Bento card)**: `shadow-soft-sm`
- **Level 2 (hover / active button)**: `shadow-soft-md`
- **Level 3 (modals, drawers, floating triggers)**: `shadow-soft-lg` plus `backdrop-blur-md`
- **Inset (inputs, track wells)**: `shadow-soft-inset`

## States & Interaction
- **Transition Style**: `all 0.25s cubic-bezier(0.25, 0.8, 0.25, 1)`
- **Hover State**: Raise one elevation level (`shadow-soft-sm` to `shadow-soft-md`) with `transform: translateY(-2px)`.
- **Active / Pressed State**: Tactile press with `transform: scale(0.98)`, dropping back to `shadow-soft-sm`.
- **Form Inputs / Editor**: Use `shadow-soft-inset` to indicate writeable areas.
