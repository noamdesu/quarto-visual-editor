# Design Tokens — Quarto Visual Editor: every visual token for light and dark themes, as tables and copy-paste CSS.

Token set **Quarto Visual Editor Design Tokens**, version 1.1.0, updated 2027-01-02. Calm, paper-first, muted scholarly palette with day-one RTL logical tokens.

Light is the default theme. Dark applies when the root element has `data-theme="dark"`, or when the system prefers dark and the root does not have `data-theme="light"`. Under `prefers-reduced-motion: reduce`, all motion durations become 0 ms. See `typography.md`, `rtl-rules.md`, and `component-specs.md` for usage.

## Spacing

| JSON token | CSS custom property | Value |
|---|---|---|
| `spacing.0` | `--space-0` | `0px` |
| `spacing.1` | `--space-1` | `4px` |
| `spacing.2` | `--space-2` | `8px` |
| `spacing.3` | `--space-3` | `12px` |
| `spacing.4` | `--space-4` | `16px` |
| `spacing.5` | `--space-5` | `20px` |
| `spacing.6` | `--space-6` | `24px` |
| `spacing.8` | `--space-8` | `32px` |
| `spacing.10` | `--space-10` | `40px` |
| `spacing.12` | `--space-12` | `48px` |
| `spacing.16` | `--space-16` | `64px` |

## Radii

| JSON token | CSS custom property | Value |
|---|---|---|
| `radii.none` | `--radius-none` | `0px` |
| `radii.xs` | `--radius-xs` | `3px` |
| `radii.sm` | `--radius-sm` | `4px` |
| `radii.md` | `--radius-md` | `6px` |
| `radii.lg` | `--radius-lg` | `8px` |
| `radii.xl` | `--radius-xl` | `12px` |
| `radii.pill` | `--radius-pill` | `9999px` |

## Elevation / Shadows

| JSON token | CSS custom property | Light | Dark |
|---|---|---|---|
| `themes.*.shadow.sm` | `--shadow-sm` | `0 1px 2px rgba(30, 29, 26, 0.06)` | `0 1px 2px rgba(0, 0, 0, 0.28)` |
| `themes.*.shadow.md` | `--shadow-md` | `0 4px 14px rgba(30, 29, 26, 0.09), 0 1px 3px rgba(30, 29, 26, 0.05)` | `0 6px 18px rgba(0, 0, 0, 0.38), 0 1px 3px rgba(0, 0, 0.24)` |
| `themes.*.shadow.lg` | `--shadow-lg` | `0 12px 32px rgba(30, 29, 26, 0.12), 0 2px 6px rgba(30, 29, 26, 0.06)` | `0 14px 36px rgba(0, 0, 0, 0.48), 0 2px 8px rgba(0, 0, 0.30)` |

## Motion Durations

| JSON token | CSS custom property | Value |
|---|---|---|
| `motion.duration.instant` | `--duration-instant` | `80ms` |
| `motion.duration.fast` | `--duration-fast` | `140ms` |
| `motion.duration.normal` | `--duration-normal` | `200ms` |
| `motion.duration.slow` | `--duration-slow` | `280ms` |

## Motion Easing

| JSON token | CSS custom property | Value |
|---|---|---|
| `motion.easing.standard` | `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` |
| `motion.easing.decelerate` | `--ease-decelerate` | `cubic-bezier(0, 0.2, 1)` |
| `motion.easing.accelerate` | `--ease-accelerate` | `cubic-bezier(0.4, 0, 1, 1)` |

## Z-index Layers

| JSON token | CSS custom property | Value |
|---|---|---|
| `zIndex.base` | `--z-base` | `0` |
| `zIndex.sticky` | `--z-sticky` | `10` |
| `zIndex.sidebar` | `--z-sidebar` | `20` |
| `zIndex.toolbar` | `--z-toolbar` | `30` |
| `zIndex.banner` | `--z-banner` | `35` |
| `zIndex.popover` | `--z-popover` | `50` |
| `zIndex.picker` | `--z-picker` | `60` |
| `zIndex.commandPalette` | `--z-command-palette` | `70` |
| `zIndex.toast` | `--z-toast` | `80` |

## Colors: Neutrals and Accent

| JSON token | CSS custom property | Light | Dark |
|---|---|---|---|
| `themes.*.color.bgCanvas` | `--color-bg-canvas` | `#FAF9F6` | `#1B1B19` |
| `themes.*.color.bgSurface` | `--color-bg-surface` | `#FFFFFF` | `#22221F` |
| `themes.*.color.bgSidebar` | `--color-bg-sidebar` | `#F3F2EE` | `#171715` |
| `themes.*.color.bgElevated` | `--color-bg-elevated` | `#FFFFFF` | `#282825` |
| `themes.*.color.bgHover` | `--color-bg-hover` | `#ECEAE3` | `#2F2F2B` |
| `themes.*.color.bgActive` | `--color-bg-active` | `#E4E1D8` | `#383732` |
| `themes.*.color.bgCode` | `--color-bg-code` | `#F4F3EE` | `#242420` |
| `themes.*.color.backdrop` | `--color-backdrop` | `rgba(0, 0, 0, 0.4)` | `rgba(0, 0, 0, 0.4)` |
| `themes.*.color.borderSubtle` | `--color-border-subtle` | `#E7E5DE` | `#2C2C28` |
| `themes.*.color.borderDefault` | `--color-border-default` | `#D8D5CC` | `#3A3934` |
| `themes.*.color.borderStrong` | `--color-border-strong` | `#BCB8AC` | `#525049` |
| `themes.*.color.borderInput` | `--color-border-input` | `#8A877E` | `#6F6D65` |
| `themes.*.color.textPrimary` | `--color-text-primary` | `#1E1D1A` | `#EDEBE6` |
| `themes.*.color.textSecondary` | `--color-text-secondary` | `#57554E` | `#B4B1A8` |
| `themes.*.color.textMuted` | `--color-text-muted` | `#6B6860` | `#928F86` |
| `themes.*.color.textDisabled` | `--color-text-disabled` | `#A6A39A` | `#5C5A54` |
| `themes.*.color.accent` | `--color-accent` | `#3B5B8A` | `#7EA6DE` |
| `themes.*.color.accentHover` | `--color-accent-hover` | `#2F4A73` | `#95B8E8` |
| `themes.*.color.accentSubtle` | `--color-accent-subtle` | `#EDF2F8` | `#222D3D` |
| `themes.*.color.accentBorder` | `--color-accent-border` | `#C5D4E8` | `#344966` |

## Colors: Semantic

| JSON token | CSS custom property | Light | Dark |
|---|---|---|---|
| `themes.*.color.semanticSuccess` | `--color-semantic-success` | `#256D3B` | `#68C483` |
| `themes.*.color.semanticWarning` | `--color-semantic-warning` | `#945E0B` | `#E8B356` |
| `themes.*.color.semanticDanger` | `--color-semantic-danger` | `#A82828` | `#E87A7A` |
| `themes.*.color.semanticInfo` | `--color-semantic-info` | `#2F5B8E` | `#7EA6DE` |

## Colors: Citation Chips

| JSON token | CSS custom property | Light | Dark |
|---|---|---|---|
| `themes.*.color.chipBg` | `--color-chip-bg` | `#EEF2F7` | `#242E3D` |
| `themes.*.color.chipBgHover` | `--color-chip-bg-hover` | `#E2EAF4` | `#2C394C` |
| `themes.*.color.chipBgSelected` | `--color-chip-bg-selected` | `#D6E3F3` | `#34465E` |
| `themes.*.color.chipBorder` | `--color-chip-border` | `#CBD8E8` | `#3B4E6B` |
| `themes.*.color.chipBorderSelected` | `--color-chip-border-selected` | `#3B5B8A` | `#7EA6DE` |
| `themes.*.color.chipText` | `--color-chip-text` | `#233B5E` | `#D5E4FA` |
| `themes.*.color.chipInvalidBg` | `--color-chip-invalid-bg` | `#FDF2F2` | `#3A2222` |
| `themes.*.color.chipInvalidBorder` | `--color-chip-invalid-border` | `#E5B4B4` | `#783B3B` |
| `themes.*.color.chipInvalidText` | `--color-chip-invalid-text` | `#9B2C2C` | `#F5B8B8` |

## Colors: Trust Banner

| JSON token | CSS custom property | Light | Dark |
|---|---|---|---|
| `themes.*.color.trustUntrustedBg` | `--color-trust-untrusted-bg` | `#FDF7EC` | `#332A1A` |
| `themes.*.color.trustUntrustedBorder` | `--color-trust-untrusted-border` | `#E8CFA0` | `#6B5228` |
| `themes.*.color.trustUntrustedText` | `--color-trust-untrusted-text` | `#6B4710` | `#F3D397` |
| `themes.*.color.trustTrustedBg` | `--color-trust-trusted-bg` | `#EFF7F1` | `#1D2F23` |
| `themes.*.color.trustTrustedBorder` | `--color-trust-trusted-border` | `#B9DFC3` | `#335E42` |
| `themes.*.color.trustTrustedText` | `--color-trust-trusted-text` | `#1E5631` | `#A9DFB8` |
| `themes.*.color.trustRunningBg` | `--color-trust-running-bg` | `#EEF3FA` | `#1E2A3B` |
| `themes.*.color.trustRunningBorder` | `--color-trust-running-border` | `#C2D4EC` | `#354F73` |
| `themes.*.color.trustRunningText` | `--color-trust-running-text` | `#254570` | `#B7D2F5` |
| `themes.*.color.trustErrorBg` | `--color-trust-error-bg` | `#FDF2F2` | `#382121` |
| `themes.*.color.trustErrorBorder` | `--color-trust-error-border` | `#E8B8B8` | `#753A3A` |
| `themes.*.color.trustErrorText` | `--color-trust-error-text` | `#8C2626` | `#F5B8B8` |

## Typography: Font Families

| JSON token | CSS custom property | Value |
|---|---|---|
| `typography.fontFamily.prose` | `--font-prose` | `'Noto Serif Hebrew', 'Noto Naskh Arabic', 'Noto Serif', Georgia, serif` |
| `typography.fontFamily.proseLatin` | `--font-prose-latin` | `'Noto Serif', Georgia, serif` |
| `typography.fontFamily.proseHebrew` | `--font-prose-hebrew` | `'Noto Serif Hebrew', 'Noto Serif', serif` |
| `typography.fontFamily.proseArabic` | `--font-prose-arabic` | `'Noto Naskh Arabic', 'Noto Serif', serif` |
| `typography.fontFamily.ui` | `--font-ui` | `'IBM Plex Sans Hebrew', 'IBM Plex Sans Arabic', 'Inter', system-ui, -apple-system, sans-serif` |
| `typography.fontFamily.mono` | `--font-mono` | `'JetBrains Mono', 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace` |

## Typography: Font Sizes

| JSON token | CSS custom property | Value |
|---|---|---|
| `typography.fontSize.2xs` | `--text-2xs` | `11px` |
| `typography.fontSize.xs` | `--text-xs` | `12px` |
| `typography.fontSize.sm` | `--text-sm` | `13px` |
| `typography.fontSize.ui` | `--text-ui` | `14px` |
| `typography.fontSize.prose` | `--text-prose` | `17px` |
| `typography.fontSize.h4` | `--text-h4` | `18px` |
| `typography.fontSize.h3` | `--text-h3` | `20px` |
| `typography.fontSize.h2` | `--text-h2` | `24px` |
| `typography.fontSize.h1` | `--text-h1` | `30px` |
| `typography.fontSize.docTitle` | `--text-doc-title` | `34px` |

## Typography: Line Heights

| JSON token | CSS custom property | Value |
|---|---|---|
| `typography.lineHeight.tight` | `--leading-tight` | `1.25` |
| `typography.lineHeight.ui` | `--leading-ui` | `1.45` |
| `typography.lineHeight.proseLatin` | `--leading-prose-latin` | `1.65` |
| `typography.lineHeight.proseHebrew` | `--leading-prose-hebrew` | `1.72` |
| `typography.lineHeight.proseArabic` | `--leading-prose-arabic` | `1.85` |
| `typography.lineHeight.code` | `--leading-code` | `1.55` |

## Typography: Measure

| JSON token | CSS custom property | Value |
|---|---|---|
| `typography.measure.proseMin` | `--measure-prose-min` | `58ch` |
| `typography.measure.proseIdeal` | `--measure-prose-ideal` | `66ch` |
| `typography.measure.proseMaxPx` | `--measure-prose-max` | `720px` |

## Layout Dimensions

| JSON token | CSS custom property | Value |
|---|---|---|
| `layout.titlebarHeight` | `--layout-titlebar-height` | `44px` |
| `layout.statusBarHeight` | `--layout-status-bar-height` | `26px` |
| `layout.fileSidebarWidth` | `--layout-file-sidebar-width` | `240px` |
| `layout.inspectorWidth` | `--layout-inspector-width` | `280px` |
| `layout.pickerWidth` | `--layout-picker-width` | `360px` |
| `layout.pickerMaxHeight` | `--layout-picker-max-height` | `320px` |
| `layout.locatorpopoverWidth` | `--layout-locator-popover-width` | `320px` |
| `layout.prosePaddingInline` | `--layout-prose-padding-inline` | `48px` |
| `layout.prosePaddingBlock` | `--layout-prose-padding-block` | `40px` |

## CSS Custom Properties

Paste this block into the root stylesheet (for example `src/styles/tokens.css`).

```css
/* Quarto Visual Editor — Design Tokens (Light & Dark)
 * Import once at app root.
 * All layout rules must use CSS logical properties (inline-start/end, block-start/end).
 */

:root {
  /* Spacing */
  --space-0: 0px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;

  /* Radii */
  --radius-none: 0px;
  --radius-xs: 3px;
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-xl: 12px;
  --radius-pill: 9999px;

  /* Z-index layers */
  --z-base: 0;
  --z-sticky: 10;
  --z-sidebar: 20;
  --z-toolbar: 30;
  --z-banner: 35;
  --z-popover: 50;
  --z-picker: 60;
  --z-command-palette: 70;
  --z-toast: 80;

  /* Motion */
  --duration-instant: 80ms;
  --duration-fast: 140ms;
  --duration-normal: 200ms;
  --duration-slow: 280ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-decelerate: cubic-bezier(0, 0.2, 1);
  --ease-accelerate: cubic-bezier(0.4, 0, 1, 1);

  /* Typography */
  --font-prose: 'Noto Serif Hebrew', 'Noto Naskh Arabic', 'Noto Serif', Georgia, serif;
  --font-prose-latin: 'Noto Serif', Georgia, serif;
  --font-prose-hebrew: 'Noto Serif Hebrew', 'Noto Serif', serif;
  --font-prose-arabic: 'Noto Naskh Arabic', 'Noto Serif', serif;
  --font-ui: 'IBM Plex Sans Hebrew', 'IBM Plex Sans Arabic', 'Inter', system-ui, -apple-system, sans-serif;
  --font-mono: 'JetBrains Mono', 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;
  --text-2xs: 11px;
  --text-xs: 12px;
  --text-sm: 13px;
  --text-ui: 14px;
  --text-prose: 17px;
  --text-h4: 18px;
  --text-h3: 20px;
  --text-h2: 24px;
  --text-h1: 30px;
  --text-doc-title: 34px;
  --leading-tight: 1.25;
  --leading-ui: 1.45;
  --leading-prose-latin: 1.65;
  --leading-prose-hebrew: 1.72;
  --leading-prose-arabic: 1.85;
  --leading-code: 1.55;
  --measure-prose-min: 58ch;
  --measure-prose-ideal: 66ch;
  --measure-prose-max: 720px;

  /* Layout dimensions */
  --layout-titlebar-height: 44px;
  --layout-status-bar-height: 26px;
  --layout-file-sidebar-width: 240px;
  --layout-inspector-width: 280px;
  --layout-picker-width: 360px;
  --layout-picker-max-height: 320px;
  --layout-locator-popover-width: 320px;
  --layout-prose-padding-inline: 48px;
  --layout-prose-padding-block: 40px;

  /* Light theme colors & shadows (default) */
  --color-bg-canvas: #FAF9F6;
  --color-bg-surface: #FFFFFF;
  --color-bg-sidebar: #F3F2EE;
  --color-bg-elevated: #FFFFFF;
  --color-bg-hover: #ECEAE3;
  --color-bg-active: #E4E1D8;
  --color-bg-code: #F4F3EE;
  --color-backdrop: rgba(0, 0, 0, 0.4);
  --color-border-subtle: #E7E5DE;
  --color-border-default: #D8D5CC;
  --color-border-strong: #BCB8AC;
  --color-border-input: #8A877E;
  --color-text-primary: #1E1D1A;
  --color-text-secondary: #57554E;
  --color-text-muted: #6B6860;
  --color-text-disabled: #A6A39A;
  --color-accent: #3B5B8A;
  --color-accent-hover: #2F4A73;
  --color-accent-subtle: #EDF2F8;
  --color-accent-border: #C5D4E8;
  --color-chip-bg: #EEF2F7;
  --color-chip-bg-hover: #E2EAF4;
  --color-chip-bg-selected: #D6E3F3;
  --color-chip-border: #CBD8E8;
  --color-chip-border-selected: #3B5B8A;
  --color-chip-text: #233B5E;
  --color-chip-invalid-bg: #FDF2F2;
  --color-chip-invalid-border: #E5B4B4;
  --color-chip-invalid-text: #9B2C2C;
  --color-trust-untrusted-bg: #FDF7EC;
  --color-trust-untrusted-border: #E8CFA0;
  --color-trust-untrusted-text: #6B4710;
  --color-trust-trusted-bg: #EFF7F1;
  --color-trust-trusted-border: #B9DFC3;
  --color-trust-trusted-text: #1E5631;
  --color-trust-running-bg: #EEF3FA;
  --color-trust-running-border: #C2D4EC;
  --color-trust-running-text: #254570;
  --color-trust-error-bg: #FDF2F2;
  --color-trust-error-border: #E8B8B8;
  --color-trust-error-text: #8C2626;
  --color-semantic-success: #256D3B;
  --color-semantic-warning: #945E0B;
  --color-semantic-danger: #A82828;
  --color-semantic-info: #2F5B8E;
  --shadow-sm: 0 1px 2px rgba(30, 29, 26, 0.06);
  --shadow-md: 0 4px 14px rgba(30, 29, 26, 0.09), 0 1px 3px rgba(30, 29, 26, 0.05);
  --shadow-lg: 0 12px 32px rgba(30, 29, 26, 0.12), 0 2px 6px rgba(30, 29, 26, 0.06);
}

[data-theme="dark"] {
  --color-bg-canvas: #1B1B19;
  --color-bg-surface: #22221F;
  --color-bg-sidebar: #171715;
  --color-bg-elevated: #282825;
  --color-bg-hover: #2F2F2B;
  --color-bg-active: #383732;
  --color-bg-code: #242420;
  --color-backdrop: rgba(0, 0, 0, 0.4);
  --color-border-subtle: #2C2C28;
  --color-border-default: #3A3934;
  --color-border-strong: #525049;
  --color-border-input: #6F6D65;
  --color-text-primary: #EDEBE6;
  --color-text-secondary: #B4B1A8;
  --color-text-muted: #928F86;
  --color-text-disabled: #5C5A54;
  --color-accent: #7EA6DE;
  --color-accent-hover: #95B8E8;
  --color-accent-subtle: #222D3D;
  --color-accent-border: #344966;
  --color-chip-bg: #242E3D;
  --color-chip-bg-hover: #2C394C;
  --color-chip-bg-selected: #34465E;
  --color-chip-border: #3B4E6B;
  --color-chip-border-selected: #7EA6DE;
  --color-chip-text: #D5E4FA;
  --color-chip-invalid-bg: #3A2222;
  --color-chip-invalid-border: #783B3B;
  --color-chip-invalid-text: #F5B8B8;
  --color-trust-untrusted-bg: #332A1A;
  --color-trust-untrusted-border: #6B5228;
  --color-trust-untrusted-text: #F3D397;
  --color-trust-trusted-bg: #1D2F23;
  --color-trust-trusted-border: #335E42;
  --color-trust-trusted-text: #A9DFB8;
  --color-trust-running-bg: #1E2A3B;
  --color-trust-running-border: #354F73;
  --color-trust-running-text: #B7D2F5;
  --color-trust-error-bg: #382121;
  --color-trust-error-border: #753A3A;
  --color-trust-error-text: #F5B8B8;
  --color-semantic-success: #68C483;
  --color-semantic-warning: #E8B356;
  --color-semantic-danger: #E87A7A;
  --color-semantic-info: #7EA6DE;
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.28);
  --shadow-md: 0 6px 18px rgba(0, 0, 0, 0.38), 0 1px 3px rgba(0, 0, 0, 0.24);
  --shadow-lg: 0 14px 36px rgba(0, 0, 0, 0.48), 0 2px 8px rgba(0, 0, 0, 0.30);
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --color-bg-canvas: #1B1B19;
    --color-bg-surface: #22221F;
    --color-bg-sidebar: #171715;
    --color-bg-elevated: #282825;
    --color-bg-hover: #2F2F2B;
    --color-bg-active: #383732;
    --color-bg-code: #242420;
    --color-backdrop: rgba(0, 0, 0, 0.4);
    --color-border-subtle: #2C2C28;
    --color-border-default: #3A3934;
    --color-border-strong: #525049;
    --color-border-input: #6F6D65;
    --color-text-primary: #EDEBE6;
    --color-text-secondary: #B4B1A8;
    --color-text-muted: #928F86;
    --color-text-disabled: #5C5A54;
    --color-accent: #7EA6DE;
    --color-accent-hover: #95B8E8;
    --color-accent-subtle: #222D3D;
    --color-accent-border: #344966;
    --color-chip-bg: #242E3D;
    --color-chip-bg-hover: #2C394C;
    --color-chip-bg-selected: #34465E;
    --color-chip-border: #3B4E6B;
    --color-chip-border-selected: #7EA6DE;
    --color-chip-text: #D5E4FA;
    --color-chip-invalid-bg: #3A2222;
    --color-chip-invalid-border: #783B3B;
    --color-chip-invalid-text: #F5B8B8;
    --color-trust-untrusted-bg: #332A1A;
    --color-trust-untrusted-border: #6B5228;
    --color-trust-untrusted-text: #F3D397;
    --color-trust-trusted-bg: #1D2F23;
    --color-trust-trusted-border: #335E42;
    --color-trust-trusted-text: #A9DFB8;
    --color-trust-running-bg: #1E2A3B;
    --color-trust-running-border: #354F73;
    --color-trust-running-text: #B7D2F5;
    --color-trust-error-bg: #382121;
    --color-trust-error-border: #753A3A;
    --color-trust-error-text: #F5B8B8;
    --color-semantic-success: #68C483;
    --color-semantic-warning: #E8B356;
    --color-semantic-danger: #E87A7A;
    --color-semantic-info: #7EA6DE;
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.28);
    --shadow-md: 0 6px 18px rgba(0, 0, 0, 0.38), 0 1px 3px rgba(0, 0, 0, 0.24);
    --shadow-lg: 0 14px 36px rgba(0, 0, 0, 0.48), 0 2px 8px rgba(0, 0, 0, 0.30);
  }
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --duration-instant: 0ms;
    --duration-fast: 0ms;
    --duration-normal: 0ms;
    --duration-slow: 0ms;
  }
}
```