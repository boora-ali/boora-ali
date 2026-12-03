# Spec Delta

## Purpose

Define the content and arrangement of every screen in the frontend (public, auth, and signed-in), so that each page has one clear purpose, a consistent header, and only the elements needed for that purpose.

## ADDED Requirements

### Requirement: Standard page header
Every signed-in page SHALL start with the same header pattern: a page title (sentence case), an optional one-line description, and at most one primary action aligned to the end. The product name SHALL NOT be repeated as a page title, because it is already shown in the top bar.

#### Scenario: Diary header
- **WHEN** the user opens /places
- **THEN** the page title is "Meu diário", with the description "Lugares que você salvou e visitou." and "Novo lugar" as the only primary action, and the text "Boora Ali" is not used as the page heading

### Requirement: Diary list (/places)
The diary SHALL show, in order: header, search field with filter control, status chips, place grid, and a secondary "Ver no mapa" toggle. The discovery teaser ("Perto de você") SHALL be reduced to one quiet text link in the header description area, or removed. It SHALL NOT be a bordered banner.

#### Scenario: Diary composition
- **WHEN** the diary loads with places
- **THEN** no bordered promo banner appears between the header and the search field

#### Scenario: Map toggle
- **WHEN** the user taps "Ver no mapa"
- **THEN** the grid is replaced by the map in place, without opening a modal, and the toggle reads "Ver em lista"

### Requirement: Place detail (/places/:id)
The place detail page SHALL show: a cover photo, the name with its status chip, one primary "Adicionar visita" button, and one overflow menu containing Compartilhar, Adicionar à coleção, Editar and Excluir. Sections SHALL follow in this order: Sobre (address with map link, Instagram, notes), Resumo, and Visitas. Each visit row SHALL show date and ratings, with Ver itens / Editar / Excluir in a per-row overflow menu.

#### Scenario: Action count
- **WHEN** the place detail page renders
- **THEN** at most two action controls are visible in the title area: the primary button and the overflow trigger

#### Scenario: Map link location
- **WHEN** the place has an address
- **THEN** "Abrir no mapa" appears inside the Sobre section next to the address

### Requirement: Place, visit and item editors
The new and edit pages for places, visits, and visit items SHALL follow the form-experience rules, sit in a centered single column at most 640px wide, and show only the single back control above the title.

#### Scenario: New visit page
- **WHEN** the user opens /places/:id/visits/new
- **THEN** they see Voltar, the title "Nova visita" with the place name as the description, and the form, with no other navigation buttons

### Requirement: Discovery (/descobrir)
Discovery SHALL start with the location-consent step when location is unknown, using exactly one primary action ("Usar minha localização") and one secondary action ("Digitar um bairro"). Once results load, it SHALL show the header, search, and results in a list or map, using the same photo-first card style as the diary. Horizontal strips SHALL be limited to two per screen.

#### Scenario: First visit to discovery
- **WHEN** a user with no stored location opens /descobrir
- **THEN** a single calm card explains how location is used, with one primary and one secondary button

### Requirement: Collections (/collections, /collections/:id)
The collections list SHALL show photo-first collection cards with title and place count, and one primary "Nova coleção". Collection detail SHALL show the header, with Compartilhar, Editar and Excluir in one overflow menu, followed by the places grid using diary card rules.

#### Scenario: Collection detail actions
- **WHEN** the user opens a collection
- **THEN** share, edit and delete are inside one overflow menu, not three visible buttons

### Requirement: Account (/account)
The account page SHALL be split into sections in this order: Perfil (small avatar thumbnail, name, nickname, username), Aparência (dark mode, calm mode, language), Segurança (password), Privacidade e dados (export data, revoke consent), and Zona de risco (delete account). The avatar preview SHALL be at most 96px. Each section SHALL have its own single save action where editing applies.

#### Scenario: Section order
- **WHEN** the account page renders
- **THEN** Zona de risco is the last section, and Aparência contains the calm mode switch

### Requirement: Trash (/places/trash)
The trash SHALL explain retention in one sentence, list deleted places with their deletion date, and offer Restaurar as the per-row action. Permanent deletion SHALL follow the safe-destructive-actions rules.

#### Scenario: Restoring
- **WHEN** the user taps Restaurar on a trashed place
- **THEN** the place returns to the diary and a single confirmation toast appears

### Requirement: Landing page (/)
The landing page SHALL use the calm identity, with a sentence-case headline, the tagline "Seu diário de lugares", one primary "Criar meu diário" and one secondary "Entrar". It SHALL have at most four content sections below the hero (how it works, privacy, discovery, final call to action), and SHALL NOT use full-bleed saturated color blocks. Decorative illustrations SHALL be marked decorative so that calm mode hides them.

#### Scenario: Hero
- **WHEN** a visitor opens /
- **THEN** the hero shows the headline, tagline, one primary and one secondary button, and no large red block

### Requirement: Auth pages (/login, /register, /verify-email)
Auth pages SHALL be a single centered column at most 420px wide. Each shows the pin mark, a sentence-case title, the form with one primary submit button, and Google sign-in as a secondary button separated by "ou". The bot check SHALL render inline and quietly.

#### Scenario: Login layout
- **WHEN** a visitor opens /login
- **THEN** exactly one filled button ("Entrar") is visible, and the Google option uses the secondary style

### Requirement: Public share pages (/share/:token, /share/collections/:token)
Shared place and collection pages SHALL be read-only views that use the same photo-first, sectioned layout as the signed-in detail pages, without edit controls. They SHALL show one primary action inviting the visitor to create their own diary.

#### Scenario: Visitor views a shared place
- **WHEN** a signed-out visitor opens a share link
- **THEN** they see the place content and one "Criar meu diário" button, and no edit or delete controls

### Requirement: Legal and reading pages
The privacy policy and terms pages SHALL render as readable prose: line length at most about 70 characters, line height at least 1.6, headings in sentence case, and a short table of contents at the top.

#### Scenario: Reading the privacy policy
- **WHEN** the user opens /politica-de-privacidade on desktop
- **THEN** the text column does not exceed a comfortable reading width, and sections are reachable from the table of contents

### Requirement: Not found page
The 404 page SHALL show one plain sentence and one button back to the diary (signed in) or to the home page (signed out).

#### Scenario: Unknown route
- **WHEN** the user opens a URL that does not exist
- **THEN** they see "Não encontramos esta página." and one button
