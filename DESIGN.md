---
name: Boora Ali
description: Seu diário de lugares. Quente para todo mundo, calmo para quem precisa.
colors:
  primary: "#B4493A"
  primary-deep: "#983C30"
  primary-calm: "#9C5F55"
  accent-ink-blue: "#5E6EA8"
  paper: "#FBF8F5"
  page: "#FFFFFF"
  ink: "#2B2622"
  pencil: "#6B625B"
  hairline: "#ECE5DE"
  night-paper: "#1C1917"
  night-page: "#262220"
  night-ink: "#EDE7E1"
  night-primary: "#E08B7C"
typography:
  headline:
    fontFamily: "DM Sans, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.25
  title:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
  full: "9999px"
spacing:
  xs: "0.5rem"
  sm: "0.75rem"
  md: "1rem"
  lg: "1.5rem"
  xl: "2.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.page}"
    rounded: "{rounded.md}"
    padding: "0.5rem 1.25rem"
    height: "2.75rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-deep}"
  button-outline:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0.5rem 1.25rem"
    height: "2.75rem"
  button-ghost:
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "2.75rem"
  input-default:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0.5rem 0.75rem"
    height: "2.75rem"
  chip-default:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    padding: "0.5rem 0.875rem"
  chip-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.page}"
    rounded: "{rounded.full}"
  card-place:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
---

# Design System: Boora Ali

## Overview

**Creative North Star: "O caderno no bolso"**

Boora Ali is a well-kept pocket notebook: warm, personal and quiet by default. Photos of places and the names people give them carry the feeling; the interface steps back so they can. Each screen has one job and one primary action, terms stay the same everywhere, and the page never competes with the memory it holds.

The default mode is designed for everyone, neurotypical users included: warm off-white paper, a coral accent, real photography and one gentle authored motion (an interactive card lifts when you reach for it). Calm mode is an opt-in setting, never a downgrade: it keeps every function and removes motion, decorative imagery and accent saturation for people who need a lower-stimulus page. Both modes work in light and dark.

The system replaces an earlier neo-brutalist look (Impact capitals, 3px black borders, offset shadows). That look is an anti-reference now.

**Key Characteristics:**
- One primary action per screen; secondary actions live in an overflow menu.
- Photo-first place cards; the place name is the strongest text on the card.
- Sentence case everywhere, including the brand ("Boora Ali").
- Warm for everyone by default, calm on request; never stimulating by surprise.
- Private by default: no rankings, streaks, counters or engagement prompts.

## Colors

A warm paper-and-ink palette with a single coral voice for action.

### Primary
- **Coral de ação** (#B4493A): the one primary button per screen, the active chip, focus rings, links and the selection tint. It passes AA as text on paper (5.02:1) and carries white text (5.31:1).
- **Coral fundo** (#983C30): pressed and hover state of the primary action.
- **Coral calmo** (#9C5F55): replaces the primary in calm mode; lower saturation, still AA.
- **Coral noturno** (#E08B7C): primary in dark mode, with ink-dark text on top.

### Secondary
- **Tinta azul** (#5E6EA8): rare informational accent (maps, links inside data). Never a second call to action.

### Neutral
- **Papel** (#FBF8F5): the page background, the warm field everything sits on.
- **Folha** (#FFFFFF): cards, inputs, dialogs and menus.
- **Tinta** (#2B2622): body and heading text.
- **Lápis** (#6B625B): secondary text and metadata (5.63:1 on paper).
- **Linha** (#ECE5DE): hairline borders and dividers.
- **Papel noturno / Folha noturna / Tinta noturna** (#1C1917 / #262220 / #EDE7E1): the dark theme's warm charcoal and ivory.

### Named Rules
**The One Voice Rule.** Coral marks action or the current state. A screen shows at most one coral-filled control; decoration never uses it.

**The Neutral Chip Rule.** Filter chips are neutral until selected. Status is told by an icon plus a word, never by a rainbow of chip colors.

## Typography

**Body Font:** DM Sans (with system-ui, -apple-system, Segoe UI)

**Character:** one humanist sans for everything, so the voice stays even and predictable. Hierarchy comes from size and weight steps, never from capitals, tracking or a second display face.

### Hierarchy
- **Headline** (600, 1.5rem rising to 1.875rem, 1.25): page titles in the page header; one per screen.
- **Title** (600, 1.125rem, 1.35): section headings and place names on cards.
- **Body** (400, 1rem, 1.5): notes, descriptions and forms. Reading pages cap the measure at 62ch (about 70 characters in DM Sans).
- **Label** (500, 0.875rem, 1.4): buttons, chips, metadata lines. Never uppercase.

### Named Rules
**The Sentence Case Rule.** No uppercase labels, no letter-spacing tricks, no all-caps brand. "Novo lugar", not "NOVO LUGAR".

**The Even Lines Rule.** Headings balance their lines and paragraphs avoid single-word last lines (`text-wrap: balance` and `pretty`).

## Layout

Single centered column, `max-width` about 64rem for lists and 40rem for editors and forms, with 1rem side padding on mobile and 1.5rem from 640px. Lists of places are a responsive grid of photo cards (1 column on mobile, up to 4 on wide screens). Editors keep the submit action sticky at the bottom on mobile. Spacing steps are 0.5 / 0.75 / 1 / 1.5 / 2.5rem: tight inside a group, generous between groups, more space above a heading than below it. Mobile is primary; desktop adds columns, never extra controls.

## Elevation & Depth

Flat at rest, lifted only by interaction. The hairline border carries the edge of every surface; shadow is a response, not a costume.

### Shadow Vocabulary
- **Hairline lift** (`box-shadow: 0 1px 2px rgb(43 38 34 / 0.05)`): resting cards and inputs; barely there.
- **Reach lift** (`box-shadow: 0 2px 4px rgb(43 38 34 / 0.05), 0 12px 28px -8px rgb(43 38 34 / 0.16)`): an interactive card under the pointer or keyboard focus, and floating menus.

### Named Rules
**The Quiet Lift Rule.** Shadow signals interaction or overlap. A card lifts 2px with the reach shadow on hover or focus in default mode; in calm mode or with reduced motion it stays still.

**The One Moment Rule.** Default mode has one authored motion: the card lift (220ms, `cubic-bezier(0.16, 1, 0.3, 1)`). Everything else changes state without travel; only loading indicators move. Calm mode and `prefers-reduced-motion` remove all animation and transition, loading shimmer included.

## Shapes

Gently rounded and consistent: controls and inputs at 0.75rem, cards and dialogs at 1rem, chips and avatars fully round. Photos sit inside the card's rounded clip at 4:3 on cards and 16:9 on detail covers. Borders are always 1px hairlines.

## Components

### Buttons
- **Shape:** gently rounded (0.75rem), 2.75rem tall so every target meets 44px.
- **Primary:** coral fill with white label (0.5rem 1.25rem padding). One per screen.
- **Hover / Focus:** fill deepens to Coral fundo; focus shows a 2px coral outline offset by 2px. No movement.
- **Outline / Ghost:** white or transparent with ink label, for the secondary action (for example "Entrar" next to "Criar meu diário").

### Chips
- **Style:** fully round, white with hairline border, ink label and a small icon.
- **State:** selected chip turns coral with white text and sets `aria-pressed`; only one filter group per screen.

### Cards / Containers
- **Corner Style:** 1rem.
- **Background:** Folha (#FFFFFF) on Papel.
- **Shadow Strategy:** hairline at rest, reach lift on hover and focus (see Elevation).
- **Border:** 1px Linha.
- **Internal Padding:** 1rem; photo bleeds to the card edge on top.

### Inputs / Fields
- **Style:** white field, 1px border, 0.75rem radius, 2.75rem tall, 1rem text on mobile.
- **Focus:** 2px coral outline, caret in coral.
- **Error / Disabled:** the error sits inline under the field in plain words with `role="alert"`; no toasts for validation. Disabled drops to 50% opacity.

### Navigation
- **Style:** sticky top bar on Papel with a hairline bottom border, the pin mark and "Boora Ali" in title weight, and three destinations: Descobrir, Meu diário, Coleções. Account lives in a menu.
- **Mobile:** a bottom bar with the same three destinations and icon plus label.

### Overflow menu (signature)
Every secondary or destructive action (share, edit, add to collection, delete) lives behind a single "Mais ações" button, so the screen shows one obvious next step. Destructive choices always confirm in a dialog whose Cancel button takes focus first.

## Do's and Don'ts

### Do:
- **Do** keep the default mode warm for everyone: real photos, coral for the primary action, the single card-lift moment.
- **Do** offer calm mode as a setting that removes motion, decorative imagery and saturation while keeping every feature.
- **Do** use one primary action per screen and move the rest into the overflow menu.
- **Do** keep touch targets at least 2.75rem and focus outlines always visible.
- **Do** use the same word for the same thing on every screen (lugar, visita, coleção, diário).

### Don't:
- **Don't** bring back the neo-brutalist look: uppercase Impact headings, 3px black borders or hard offset shadows.
- **Don't** add rankings, star leaderboards, streaks, counters or engagement prompts.
- **Don't** use more than one coral-filled control on a screen, or coral as decoration.
- **Don't** animate entrances or autoplay content. Only loading indicators (skeleton shimmer, spinner, top bar) move, and the card lift is the one authored moment.
- **Don't** put an eyebrow label above a heading; the heading speaks alone.
