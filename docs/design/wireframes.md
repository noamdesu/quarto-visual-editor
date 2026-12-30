# Wireframes

## Layout: Default (LTR)

```
+----------------------------------------------------------+
| Toolbar                                                  |
+----------------------------+-----------------------------+
|                            |                             |
|  Block Palette            |  Editor Canvas              |
|                            |                             |
|  - Code blocks             |  [source | preview tabs]  |
|  - Markdown                |                             |
|  - Callouts                |                             |
|  - Figures                 |                             |
|                            |                             |
+----------------------------+-----------------------------+
| Status Bar                                               |
+----------------------------------------------------------+
```

## Layout: RTL Mode

Mirror the LTR layout: Block Palette moves to the right edge,
Toolbar and Status Bar remain full-width. Text alignment flips
to right-to-left per `rtl-rules.md`.

## Layout: Preview-Focused

Preview Pane expands to full width; Editor Canvas collapses to
a slide-over drawer accessible via toggle.

## Interaction Notes
- Drag blocks from palette onto canvas
- Double-click canvas block to edit inline
- Keyboard: Tab cycles focus between palette, canvas, preview
