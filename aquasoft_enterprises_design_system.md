---
name: "AquaSoft Enterprises — Pure Commerce Design System"
description: "A crisp, trustworthy e-commerce design system combining Amazon/Flipkart shopping clarity with AquaSoft's navy, royal blue, and aqua water-purification identity."
---

## Overview

AquaSoft Enterprises is a modern water purification e-commerce storefront serving homeowners, offices, and commercial buyers. The interface pairs high-clarity retail density—scannable product cards, clear MRP vs. offer pricing, and persistent category navigation—with a clean, refreshing aqua-and-navy visual identity inspired by pure water.

The design style is **Corporate / Modern**: structured white product cards on a cool-tinted `#F6FAFD` canvas, anchored by a deep navy navigation bar and vibrant aqua calls to action.

## Colors

The palette is anchored by AquaSoft's royal blue (`#0A4C86`), deep navy (`#072A4A`), and bright aqua (`#0088B8` / `#00A3E0`) against crisp white card surfaces and cool ice-blue backgrounds.

- **Primary:** Deep royal blue (`#003562` / `#0A4C86`) for primary headings, trust badges, and key brand anchors.
- **Secondary:** Aqua teal (`#00658A` / `#0088B8`) for interactive CTAs ("Add to Cart", "Shop Now", search submit) and active highlights.
- **Surface & Containers:** Pure white (`#FFFFFF`) for product cards and header, resting on cool pale aqua-gray (`#F6FAFD` / `#F0F4F7`).
- **Semantic & Utility:** Crisp green (`#137333`) for stock availability and savings badges; WhatsApp green (`#128C7E`) for direct order enquiry buttons.

```yaml
colors:
  navy-deep: "#072A4A"
  on-navy-deep: "#FFFFFF"
  aqua-bright: "#00A3E0"
  aqua-soft: "#E3F3FF"
  on-aqua-soft: "#00344A"
  success: "#137333"
  on-success: "#FFFFFF"
  success-soft: "#E6F4EA"
  on-success-soft: "#0D5224"
  warning: "#B06000"
  on-warning: "#FFFFFF"
  whatsapp: "#0E766A"
  on-whatsapp: "#FFFFFF"
  light:
    primary: "#003562"
    on-primary: "#FFFFFF"
    primary-container: "#0A4C86"
    on-primary-container: "#FFFFFF"
    secondary: "#00658A"
    on-secondary: "#FFFFFF"
    secondary-container: "#C4E7FF"
    on-secondary-container: "#00344A"
    tertiary: "#163556"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#2F4C6E"
    on-tertiary-container: "#FFFFFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F6FAFD"
    on-background: "#171C1F"
    surface: "#F6FAFD"
    surface-dim: "#D6DBDD"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F0F4F7"
    surface-container: "#EAEEF1"
    surface-container-high: "#E5E9EC"
    surface-container-highest: "#DFE3E6"
    on-surface: "#171C1F"
    surface-variant: "#DEE2ED"
    on-surface-variant: "#424750"
    outline: "#727781"
    outline-variant: "#C2C6D1"
    inverse-surface: "#2C3134"
    inverse-on-surface: "#EDF1F4"
    inverse-primary: "#A3C9FF"
    shadow: "#000000"
    scrim: "#000000"
  dark:
    primary: "#A3C9FF"
    on-primary: "#00315C"
    primary-container: "#0A4C86"
    on-primary-container: "#FFFFFF"
    secondary: "#7CD0FF"
    on-secondary: "#00344A"
    secondary-container: "#2E9ACB"
    on-secondary-container: "#001723"
    tertiary: "#ACC9F1"
    on-tertiary: "#123252"
    tertiary-container: "#2F4C6E"
    on-tertiary-container: "#FFFFFF"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#0F1416"
    on-background: "#DFE3E6"
    surface: "#0F1416"
    surface-dim: "#0F1416"
    surface-bright: "#353A3C"
    surface-container-lowest: "#0A0F11"
    surface-container-low: "#171C1F"
    surface-container: "#1B2023"
    surface-container-high: "#262B2D"
    surface-container-highest: "#313538"
    on-surface: "#DFE3E6"
    surface-variant: "#424750"
    on-surface-variant: "#C2C6D1"
    outline: "#8C919B"
    outline-variant: "#424750"
    inverse-surface: "#DFE3E6"
    inverse-on-surface: "#2C3134"
    inverse-primary: "#2A609B"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

**Wix Madefor Display** gives hero headlines, section titles, and product names a clean geometric authority. **Instrument Sans** handles body copy, specifications, navigation, and dense product metadata with high legibility at small sizes. **Source Code Pro** is used for SKUs, TDS readings, and technical model codes.

```yaml
typography:
  display-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 50px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.15px
  headline-sm:
    fontFamily: "Wix Madefor Display"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.3px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The storefront uses a **Max-Width Centered Grid** (`max-w-[1360px] mx-auto`) on desktop with `16px` mobile / `24px` tablet+ horizontal gutters. Product grids scale cleanly: 5 columns on desktop (`xl:grid-cols-5`), 3–4 columns on tablet (`md:grid-cols-3 lg:grid-cols-4`), and 2 columns on mobile (`grid-cols-2`).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Cards sit on `#FFFFFF` (`surface-container-lowest`) with crisp `1px` borders (`border-light-outline-variant/60`) and subtle ambient elevation on hover (`hover:shadow-md`). Avoid heavy drop shadows or glassmorphism; keep product photography crisp and uncluttered.

## Shapes

Modern, approachable rounded corners: `8px` (`DEFAULT`) for buttons and inputs, `12px` (`md`) for product cards and promotional tiles, `16px` (`lg`) for hero banners and feature blocks, and `9999px` (`full`) for pills, badges, and carousel dots.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and immediate. Button hovers, card lifts, and carousel transitions complete within `150ms–250ms` using `ease-out` deceleration. Only `transform`, `opacity`, and color properties animate.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Trustworthy, clear, and helpful—like an experienced water-quality specialist paired with a streamlined online store.
- **Capitalisation:** Title Case for navigation items, section headers, and product names; Sentence case for descriptions, specs, and helper text.
- **Currency & Units:** Indian Rupee (`₹`) with `tabular-nums` formatting (`₹12,999`), capacities in `LPH` (Liters Per Hour) or `L` (Liters), and TDS in `ppm`.
- **Action Labels:** Direct e-commerce verbs (`Add to Cart`, `View Details`, `Shop Now`, `Buy / Enquire on WhatsApp`, `Send Order Enquiry on WhatsApp`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
