# Spec Delta

## Purpose

Define how Boora Ali looks: its brand mark, its design tokens, and the brand assets derived from them. The goal is a calm, low-stimulation, journal-like identity that stays consistent across the app, the PWA and link previews.

## ADDED Requirements

### Requirement: Calm color palette
The interface SHALL use a warm off-white page background, white surfaces, a soft near-black text color, hairline borders, one coral primary color, and one muted periwinkle secondary color. No other saturated hues SHALL appear in chrome (navigation, buttons, chips, cards). Semantic colors (success, warning, danger) are allowed only in feedback messages.

#### Scenario: Primary color is reserved
- **WHEN** any screen is rendered in light mode
- **THEN** the coral primary appears only on the active navigation item, the single primary button, the active filter chip, links, and focus rings

#### Scenario: Text contrast
- **WHEN** body text, button labels, or chip labels are measured against their background
- **THEN** the contrast ratio is at least 4.5:1 (WCAG AA) in both light and dark mode

### Requirement: Calm typography
The interface SHALL use one sans-serif family. Body text SHALL be at regular weight. Headings SHALL use sentence case and SHALL NOT be rendered in all caps. Body text SHALL be at least 16px on mobile.

#### Scenario: No all-caps headings
- **WHEN** a page title, section title, or button label is rendered
- **THEN** it appears in sentence case, with no CSS uppercase transform

### Requirement: Soft surfaces
Cards, inputs, buttons, menus and dialogs SHALL have rounded corners and SHALL be separated by hairline borders or one soft, blurred elevation. Thick black outlines and hard offset shadows SHALL NOT be used.

#### Scenario: Card appearance
- **WHEN** a place card is displayed
- **THEN** it has rounded corners, no outline thicker than 1px, and no offset solid shadow

### Requirement: No ambient decoration
The app SHALL NOT render a full-page texture or grain overlay and SHALL NOT animate the whole page on route change.

#### Scenario: Route change
- **WHEN** the user navigates between routes
- **THEN** the new page appears without a page-wide fade or slide animation

### Requirement: Pin brand mark
The Boora Ali mark SHALL be a single-color rounded map pin with a bookmark notch, drawn in the coral primary color on a transparent background. It SHALL have no outline, offset shadow, or additional accent shapes. The product name SHALL remain "Boora Ali".

#### Scenario: Mark in navigation
- **WHEN** the top navigation, account menu, landing page, or terms modal shows the logo
- **THEN** it shows the new pin mark next to "Boora Ali" in sentence-case text

### Requirement: Wordmark and tagline
The product name SHALL be written "Boora Ali" (capital B and A, the rest lowercase) everywhere in the UI, the metadata and the brand assets, and SHALL never be rendered in all caps. The tagline SHALL be "Seu diário de lugares" (pt-BR) and "Your diary of places" (en), replacing "Vá. Viva. Guarde." in the UI and the page metadata.

#### Scenario: Page title metadata
- **WHEN** any page's document title or meta description includes the brand
- **THEN** it uses "Boora Ali" and, where a tagline appears, "Seu diário de lugares"

#### Scenario: Landing headline
- **WHEN** the landing page renders
- **THEN** "Vá. Viva. Guarde." does not appear

### Requirement: Derived brand assets
The favicon, the PWA icons (192px, 512px, and 512px maskable), the Open Graph image, and the web manifest SHALL be derived from the new mark and palette. The manifest `theme_color` and `background_color` SHALL match the new page background.

#### Scenario: Installed PWA
- **WHEN** the app is installed as a PWA or added to a home screen
- **THEN** the launcher icon shows the new pin on the off-white background, and the splash or theme color matches the app background

#### Scenario: Link preview
- **WHEN** a Boora Ali URL is shared and a link preview is generated
- **THEN** the OG image shows the new mark and palette

### Requirement: Dark mode parity
Dark mode SHALL apply the same rules (one accent, soft surfaces, no outlines or offset shadows) using a warm dark background and a desaturated coral.

#### Scenario: Dark mode toggled
- **WHEN** the user enables dark mode
- **THEN** all calm-identity rules above still hold, and the contrast requirement is met
