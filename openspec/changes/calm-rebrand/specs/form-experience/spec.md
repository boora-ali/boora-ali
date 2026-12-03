# Spec Delta

## Purpose

Make every form (place, visit, visit item, collection, account, password, auth, feedback) calm and predictable: clear labels, little noise, one save action, and gentle, specific error messages.

## ADDED Requirements

### Requirement: Labelled fields
Every input SHALL have a visible label above it. Placeholders SHALL only show an example and SHALL NOT replace the label. Required fields SHALL be marked consistently, and optional fields SHALL be marked "(opcional)".

#### Scenario: Name field
- **WHEN** the new place form renders
- **THEN** "Nome" is shown as a label above the input, and the placeholder only shows an example

### Requirement: Character counters only near the limit
Character counters SHALL be hidden until the value reaches 80% of the field's maximum length. Once shown, they SHALL stay muted until the limit is reached.

#### Scenario: Short value
- **WHEN** the user has typed 10 of 200 allowed characters
- **THEN** no counter is visible under the field

#### Scenario: Near limit
- **WHEN** the user has typed 170 of 200 characters
- **THEN** a muted "170/200" counter appears

### Requirement: Manageable choice lists
A choice list with more than 8 options (for example place category) SHALL be offered as a searchable select control (single or multiple choice, matching the field), not as a wall of chips. Lists with 8 or fewer options MAY be shown as chips that follow the uniform chip style.

#### Scenario: Choosing a category
- **WHEN** the user opens the category field on the place form
- **THEN** they see a searchable list, and only the selected values are shown as removable chips

### Requirement: Grouped sections
Long forms SHALL be split into titled sections, each with a one-line description, and fields SHALL keep a single-column layout on mobile. Optional sections (for example Instagram or detailed location) MAY be collapsed by default and labelled "(opcional)".

#### Scenario: Place form structure
- **WHEN** the place form renders
- **THEN** it shows sections titled "Sobre o lugar" and "Localização", each with a short description, in one column

### Requirement: One save action
Each form SHALL have exactly one primary submit button with a specific verb ("Salvar lugar", "Salvar visita"). On mobile it SHALL stay reachable at the bottom of the viewport. Cancel SHALL be a secondary control. A form SHALL NOT show more than one primary button.

#### Scenario: Submitting
- **WHEN** the user submits a valid form
- **THEN** the button shows a pending state with its label kept, and on success a short confirmation appears and the user lands on the saved item

### Requirement: Gentle validation
Validation messages SHALL appear inline under the related field. They SHALL say what to do in plain words, and SHALL use an icon in addition to color. Validation SHALL run on submit and then on change for fields already marked invalid, never while the user is typing in an untouched field. Typed data SHALL never be lost because of a validation or server error.

#### Scenario: Missing name
- **WHEN** the user submits without a name
- **THEN** focus moves to the name field and "Informe o nome do lugar" appears under it, with an icon

#### Scenario: Server error
- **WHEN** saving fails on the server
- **THEN** all entered values stay in the form, and one message explains what happened, with a "Tentar de novo" option

### Requirement: Unsaved changes warning
Leaving a form that has unsaved changes SHALL ask for confirmation using an in-app dialog (Continuar editando / Sair sem salvar), not a browser alert.

#### Scenario: Navigating away
- **WHEN** the user taps Voltar after editing a field
- **THEN** a calm dialog asks whether to keep editing or leave without saving
