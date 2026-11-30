# Spec Delta

## Purpose

Lets the user keep a discovered place in their private diary as their own place, linked to its external identity so it is never duplicated and can power social and community signals.

## ADDED Requirements

### Requirement: Save discovered place
The system SHALL let the user save a discovered place, creating a private diary place owned by that user with status "want to visit", prefilled name, address, coordinates and mapped category.

#### Scenario: Save from bundle card
- **WHEN** the user taps "Save" on a discovered place
- **THEN** a new diary place is created with status "want to visit" and the card shows "in your diary"

#### Scenario: Unmapped category
- **WHEN** the external category has no matching Boora Ali category
- **THEN** the place is saved without category and the user can edit it later

### Requirement: External link on saved place
The system SHALL store the external source and external id on places saved from discovery.

#### Scenario: Link stored
- **WHEN** a discovered place is saved
- **THEN** the diary place records the provider name and the provider's place id

### Requirement: No duplicate saves
The system SHALL prevent a user from saving the same external place twice.

#### Scenario: Second save
- **GIVEN** the user already saved an external place
- **WHEN** the user tries to save it again
- **THEN** no new place is created and the existing diary place is opened

#### Scenario: Different users
- **WHEN** two different users save the same external place
- **THEN** each gets their own independent diary place

### Requirement: Saved place stays private
The system SHALL treat a saved discovered place exactly like any manually created place regarding ownership and privacy.

#### Scenario: Other user cannot read it
- **WHEN** another user requests that place by id
- **THEN** the request is denied as for any other private place
