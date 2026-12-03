# Spec Delta

## Purpose

Define the persistent app shell (top navigation, mobile bottom navigation, account menu, back navigation, footer) so that users always know where they are and how to get back, with a minimal, predictable set of controls.

## ADDED Requirements

### Requirement: Predictable primary navigation
The signed-in app SHALL expose exactly three primary destinations in this order: Descobrir, Diário, Coleções. On desktop they SHALL appear in a top bar. On mobile they SHALL appear in a bottom bar, with an icon and a text label that are always visible. The active destination SHALL be marked by a primary-colored soft pill and SHALL also be exposed through `aria-current="page"`.

#### Scenario: Mobile labels
- **WHEN** the app is viewed at a mobile width
- **THEN** each bottom-bar item shows its icon and its text label, and the labels are not hidden until hover or selection

#### Scenario: Active state
- **WHEN** the user is on any `/places/*` route
- **THEN** Diário is the only item shown as active

### Requirement: Calm top bar
The top bar SHALL show the pin mark followed by the "Boora Ali" wordmark (sentence case), the three destinations, the notifications control, and the account avatar. It SHALL be separated from the content by a hairline border or no border, and SHALL NOT use a thick rule.

#### Scenario: Wordmark casing
- **WHEN** the top bar renders
- **THEN** the wordmark reads "Boora Ali" with no uppercase transform

### Requirement: Single back control
Secondary pages (detail, edit, new, account, trash) SHALL show one back control labelled "Voltar", which returns to the logical parent screen. A separate "Início" button SHALL NOT be shown next to it.

#### Scenario: Back from new place
- **WHEN** the user opens Novo lugar from the diary and taps Voltar
- **THEN** they return to the diary, and only one navigation button was shown above the form

### Requirement: Quiet notifications
The notifications control SHALL indicate unread items with a static dot or count. It SHALL NOT pulse, bounce, or play sound.

#### Scenario: Unread notification
- **WHEN** a new notification arrives
- **THEN** a static badge appears on the bell, with no animation

### Requirement: Account menu
The account menu SHALL open on click or tap, never on hover. It SHALL list its items in a fixed order: Conta, Lixeira, appearance (dark mode, calm mode), language, Sair. Sair SHALL be visually separated from the other items.

#### Scenario: Opening the menu
- **WHEN** the user taps the avatar
- **THEN** a menu opens with the items in the fixed order, and it closes with Escape or an outside tap

### Requirement: Quiet footer
The footer SHALL be visually secondary: small muted text, no bordered or shadowed controls. It SHALL keep the required legal links (Termos de Uso, Política de Privacidade, Encarregado de Dados) and the feedback link.

#### Scenario: Footer on a content page
- **WHEN** the user scrolls to the bottom of any page
- **THEN** the footer links appear as plain muted text links, and the legal links are present
