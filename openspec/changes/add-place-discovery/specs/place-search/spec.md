# Spec Delta

## Purpose

Gives the user one search box that finds places in their own diary and nearby external places, by category, cuisine or name, within the visible map area.

## ADDED Requirements

### Requirement: Unified search box
The system SHALL provide one search box on the discovery screen that returns results in two sections: "In your diary" first, then "Around you".

#### Scenario: Diary match first
- **GIVEN** the user has a diary place named "Bar do Armando"
- **WHEN** the user types "armando"
- **THEN** that place appears in the "In your diary" section above any external result

### Requirement: Minimum input and debounce
The system SHALL only query external places after at least 3 characters and 400 ms without typing.

#### Scenario: Short input
- **WHEN** the user types 2 characters
- **THEN** only diary results are shown and no external request is made

### Requirement: Category and cuisine terms
The system SHALL interpret known pt-BR and English food terms as category or cuisine searches instead of name searches.

#### Scenario: Cuisine term
- **WHEN** the user searches "churrasco"
- **THEN** external results are barbecue and steakhouse places in the visible area, not places whose name contains "churrasco" only

#### Scenario: Diet term
- **WHEN** the user searches "vegano"
- **THEN** external results are restricted to places tagged vegan

### Requirement: Name search
The system SHALL search external places by name when the term is not a known category or cuisine.

#### Scenario: Unknown term
- **WHEN** the user searches "forno bom"
- **THEN** external places whose name matches are returned within the visible area

### Requirement: Search area
The system SHALL limit external search results to the visible map area.

#### Scenario: Results inside view
- **WHEN** a search runs
- **THEN** every external result lies inside the map bounds at the time of the search

### Requirement: Search results are rankable and filterable
The system SHALL apply the active label filters and the user's taste ranking to external search results.

#### Scenario: Filter applies to search
- **GIVEN** the "open now" chip is active
- **WHEN** the user searches "pizza"
- **THEN** only pizzerias open now are returned

### Requirement: Search shares cost guardrails
The system SHALL apply the same cache, daily budget and per-user throttle to external search as to discovery.

#### Scenario: Budget exhausted during search
- **WHEN** the daily provider budget is exhausted
- **THEN** search still returns diary results and shows that external search is resting
