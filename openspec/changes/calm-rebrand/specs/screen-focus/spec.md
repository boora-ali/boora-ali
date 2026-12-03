# Spec Delta

## Purpose

Limit the number of competing elements on each screen so that users can tell at a glance what a screen is for and what to do next. This covers one primary action, photo-first cards, uniform filters, and consistent wording.

## ADDED Requirements

### Requirement: One primary action per screen
Each screen SHALL show at most one primary (filled, accent-colored) button. Other actions SHALL use secondary (outline or ghost) styling or live in an overflow menu.

#### Scenario: Diary list
- **WHEN** the user opens the Diário (places list)
- **THEN** "Novo lugar" is the only filled primary button, "Ver no mapa" is secondary, and no duplicate "Coleções" button appears in the page header (Coleções is reachable from the primary navigation)

#### Scenario: Place detail
- **WHEN** the user opens a place detail page
- **THEN** exactly one action (add visit) is styled as primary

### Requirement: Photo-first place cards
Place cards in lists SHALL show the cover photo as the dominant element, followed by the place name and at most one line of metadata. When there is no photo, the card SHALL show a calm neutral placeholder. Per-card secondary actions (map, Instagram, share) SHALL NOT be rendered as visible buttons on the card. They SHALL be available on the place detail page or through a single overflow control.

#### Scenario: Card without extra buttons
- **WHEN** the places list shows a place that has an address and an Instagram link
- **THEN** the card shows the photo, name, and one meta line, and no "Ver no Mapa" or "Instagram" buttons

#### Scenario: Map still reachable
- **WHEN** the user opens that place
- **THEN** the map and Instagram actions are available on the detail page

### Requirement: Uniform filter chips
Status filter chips (Todos, Quero visitar, Visitado, Favorito, Não volto) SHALL share one neutral style. Each chip SHALL carry an icon and a text label. Only the active chip SHALL use the primary color. Chips SHALL NOT use per-status hues.

#### Scenario: Selecting a filter
- **WHEN** the user taps "Visitado"
- **THEN** only "Visitado" switches to the primary style, and all other chips keep the neutral style

### Requirement: Consistent terminology
Each domain concept SHALL be named with one term across the navigation, buttons, headings and empty states in each supported language. In pt-BR the terms are "lugar", "visita", "coleção" and "diário". The same action SHALL use the same verb everywhere.

#### Scenario: Creating a place
- **WHEN** the create-place action appears in the diary header, an empty state, and the mobile navigation
- **THEN** all three use the identical label

### Requirement: Calm empty and error states
Empty, loading and error states SHALL show a short plain sentence and at most one action. They SHALL NOT show flashing or looping visuals when reduced motion or calm mode is active.

#### Scenario: Empty diary
- **WHEN** a user with no places opens the diary
- **THEN** they see one sentence explaining what a place is and one "Novo lugar" button
