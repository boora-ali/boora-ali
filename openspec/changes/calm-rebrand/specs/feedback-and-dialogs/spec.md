# Spec Delta

## Purpose

Define how the app communicates state (loading, success, errors) and asks for confirmation, so that feedback is clear, short, never startling, and never hides content unexpectedly.

## ADDED Requirements

### Requirement: Content-shaped loading
While a page or section loads, the app SHALL show static placeholders shaped like the content that will appear. It SHALL NOT dim already-visible content behind a spinner overlay. With reduced motion or calm mode active, placeholders SHALL NOT shimmer.

#### Scenario: Opening a place
- **WHEN** the user opens a place detail page and data is still loading
- **THEN** they see placeholders for the photo, title and sections, and no faded content with a spinner on top

### Requirement: Short confirmations
Success feedback SHALL be a single short toast ("Lugar salvo") shown for at least 4 seconds, positioned consistently, and dismissible. At most one toast SHALL be visible at a time. Toasts SHALL NOT slide or bounce when reduced motion or calm mode is active.

#### Scenario: Two saves in a row
- **WHEN** two success events happen within a second
- **THEN** the newer toast replaces the older one instead of stacking

### Requirement: Clear errors
Error messages SHALL state what happened and what the user can do, in one or two plain sentences, and SHALL offer at most one recovery action. Technical codes SHALL NOT be shown as the main message.

#### Scenario: Network failure on list
- **WHEN** the diary list fails to load
- **THEN** the page shows "Não conseguimos carregar seus lugares." with a single "Tentar de novo" button

### Requirement: Safe destructive actions
Destructive actions (delete place, delete visit, delete collection, delete account, revoke consent) SHALL NOT be shown as primary or red buttons in normal layouts. They SHALL be placed in an overflow menu or a separate "Zona de risco" section at the bottom of the page, and SHALL always require a confirmation dialog. The dialog SHALL name exactly what will happen, and SHALL make the safe option the default focus.

#### Scenario: Deleting a visit
- **WHEN** the user views a visit row
- **THEN** Excluir is available only inside the row's overflow menu, and choosing it opens a dialog where "Cancelar" has initial focus

#### Scenario: Account deletion placement
- **WHEN** the user opens Conta
- **THEN** "Excluir conta" appears in the last section of the page, not among the first actions

### Requirement: Calm dialogs
Dialogs SHALL have a title, at most two sentences of body text, and at most two actions. They SHALL be closable with Escape. They SHALL return focus to the control that opened them.

#### Scenario: Closing a dialog
- **WHEN** the user presses Escape in a confirmation dialog
- **THEN** the dialog closes without acting, and focus returns to the trigger

### Requirement: Opt-in assistant
The chat assistant SHALL stay hidden until the user opens it, and SHALL NOT open itself, show proactive pop-ups, or animate a launcher.

#### Scenario: Page load
- **WHEN** any page loads
- **THEN** no chat window or launcher animation appears until the user activates it
