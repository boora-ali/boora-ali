# Proposal

## Why

Boora Ali's current neo-brutalist look (Impact all-caps headings, 3px black borders, hard offset shadows, saturated red blocks, five-color filter chips, a grain overlay, and entrance animations on every page) puts many competing signals on each screen. For autistic and other neurodivergent users this reads as sensory overload. The diary should feel like a quiet notebook, not a poster.

Direction chosen with the user: **A + B**.
- **A, "Quiet Journal"**, after the Behance *Travel Journal — UX/UI Case Study* (behance.net/gallery/257306483): warm off-white canvas, one coral accent, photo-first cards, one primary action per screen, one word per concept.
- **B, "Soft Calm"**, after the Behance *Inclura — Accessible E-commerce* (behance.net/gallery/230635685): soft rounded surfaces, a muted secondary palette, and user-controlled sensory settings.

## What Changes

- **BREAKING (visual)**: replace the neo-brutalist design tokens with a calm token set. This covers the warm off-white background, a soft near-black text color, hairline borders, rounded radii, one soft elevation, a single coral primary, and a muted periwinkle secondary. Dark mode is re-tuned to match.
- Typography: drop the Impact/Arial stack and ALL-CAPS headings. Use a single family (DM Sans, already loaded) at regular body weight, with sentence-case headings.
- Remove the black outlines, offset "mechanical" shadows, the grain texture overlay, and the global page fade-in.
- Rebrand the **pin logo**: a new single-color rounded pin with a bookmark notch, with no black outline, offset shadow or yellow square. Regenerate the derived brand assets from it: `favicon.svg`, `bora-ali-mark.svg`, PWA icons (192, 512, maskable), `og-image.png`, the manifest `theme_color`/`background_color`, and the `offline.html` styling.
- Place and visit cards become photo-first. The photo is the hero, followed by name and one meta line. Per-card secondary buttons ("Ver no Mapa", "Instagram") move into the place detail page or a single overflow menu.
- Status filter chips use one neutral style plus an icon. The active chip uses the primary color, replacing the blue/yellow/red/black chips.
- Each screen gets at most one primary (filled) button.
- New **calm mode** preference in Account (device-local). It disables all motion, hides decorative imagery and illustrations, and lowers accent saturation. The OS "reduce motion" setting is always honored, even with calm mode off.
- Audit UI copy so that each concept uses one term in pt-BR and en, for example "lugar", "visita" and "coleção" with no synonyms in buttons.
- **The name stays "Boora Ali"**, always written in sentence case and never in all caps. The tagline changes from "Vá. Viva. Guarde." to "Seu diário de lugares".
- **Whole-frontend scope**: every route and the shared shell are restyled and simplified:
  - **App shell**: three fixed destinations; mobile bottom bar with labels always visible; one "Voltar" control instead of Voltar + Início; static notification badge; click-only account menu; quiet footer.
  - **Forms**: labels above fields; counters only near the limit; a searchable select instead of 21 category chips; titled sections; one save button that stays reachable; inline gentle validation; an in-app unsaved-changes dialog.
  - **Feedback**: skeletons instead of dimmed content plus a spinner; at most one toast at a time; plain error messages with one recovery action; destructive actions moved into overflow menus or a final "Zona de risco" section, with a confirm dialog that focuses Cancelar; the chat assistant never opens itself.
  - **Per-screen layouts**: diary, place detail, editors, discovery, collections, account, trash, landing, auth, share pages, legal pages and 404.

## Capabilities

### New Capabilities
- `visual-identity`: the brand mark, design tokens (color, type, radius, elevation), and the derived brand assets (favicon, PWA icons, OG image, manifest colors) that define how Boora Ali looks.
- `sensory-preferences`: user-controlled and OS-driven reduction of sensory load (calm mode, reduced motion), including how it persists.
- `screen-focus`: layout rules that limit competing elements per screen. This covers one primary action, photo-first cards, single-style filters, and consistent terminology.
- `app-navigation`: the persistent shell, made up of the top and bottom navigation, account menu, back control, notifications and footer.
- `form-experience`: how every form labels, groups, validates and saves input.
- `feedback-and-dialogs`: loading, success and error feedback; confirmation dialogs; destructive-action safety; the opt-in assistant.
- `page-layouts`: the content and arrangement of each route, plus the standard page header pattern.

### Modified Capabilities
<!-- none: openspec/specs/ is empty -->

## Impact

- **Frontend only.** There are no backend, API or migration changes. Calm mode is stored in `localStorage`, like dark mode.
- `frontend/src/index.css` holds the tokens, the shadcn variable mapping, body font, grain and fade-in.
- 37 files use the brutalist utilities (`border-2`/`border-[3px]`, `shadow-[…]`, `uppercase`, `font-fraunces`). They are spread across `components/{ui,layout,places,visits,discovery,auth}` and `routes/*`, including `LandingPage.css` and `AuthPage.css`.
- `frontend/public/` holds `bora-ali-mark.svg`, `favicon.svg`, `icon-*.png`, `og-image.png`, `manifest.webmanifest` and `offline.html`. `landing-assets/*.png` are kept, but they are framed without the red block.
- New: a `useCalmMode` hook, a calm-mode toggle in `AccountPage`, and i18n keys in `locales/`.
- The shadcn primitives live in `frontend/@/components/ui/` (button, card, dialog, dropdown-menu, input, select, sheet, sonner, switch, …) and are restyled there. `components/landing/NeoBrutalistHero.{tsx,css}` is replaced. `components/feedback/*`, `BotpressChatToggle` and `PwaInstallButton` are restyled.
- Every route in `App.tsx` (18 in total) gets touched. This is effectively a frontend-wide redesign, so delivery is staged in groups (see tasks.md).
- Tests: snapshot and class-based assertions in `*.test.tsx` that check brutalist classes or copy will need updating.
- Prerendered SEO pages and Cloudflare cache need a rebuild and purge after deploy, for the new OG image and icons.
