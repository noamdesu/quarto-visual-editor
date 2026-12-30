# Component Specs

## Overview
Component specifications for the Quarto Visual Editor design system.

## Core Components

### Editor Canvas
- **Purpose**: Main editing surface for Quarto documents
- **Behavior**: Renders live preview alongside source; supports drag-and-drop block reordering
- **States**: idle, focused, dragging, error
- **Accessibility**: Keyboard navigable, ARIA live regions for preview updates

### Block Palette
- **Purpose**: Insert Quarto block types (code, markdown, callouts, figures)
- **Behavior**: Searchable; groups by category; keyboard shortcut hints
- **States**: collapsed, expanded, filtering

### Preview Pane
- **Purpose**: Rendered output of the Quarto document
- **Behavior**: Debounced re-render on source change; split or tab mode
- **States**: rendering, ready, stale, error

### Toolbar
- **Purpose**: Formatting actions and document-level controls
- **Behavior**: Context-sensitive based on cursor position
- **States**: default, selection-active

### Status Bar
- **Purpose**: Document metadata, word count, render status
- **Behavior**: Updates in real time; clickable for details

## Design Tokens Reference
All components consume tokens from `docs/design/design-tokens.md`.
RTL behavior follows `docs/design/rtl-rules.md`.
Typography follows `docs/design/typography.md`.
