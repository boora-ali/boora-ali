# Spec Delta

## Purpose

Defines how the user's location is requested, reduced, sent to third parties and kept out of storage and logs, so discovery complies with LGPD and user expectations.

## ADDED Requirements

### Requirement: Location permission is contextual
The system SHALL request browser location permission only on the discovery screen, after showing a short explanation of why it is needed.

#### Scenario: First visit
- **WHEN** the user opens discovery for the first time
- **THEN** an explainer is shown before the browser permission prompt

#### Scenario: Other screens
- **WHEN** the user opens any screen other than discovery
- **THEN** no location permission prompt is triggered

### Requirement: Fallback without location
The system SHALL let the user discover places without granting location, by typing a neighborhood or address or using the city from their profile.

#### Scenario: Permission denied
- **WHEN** the user denies location permission
- **THEN** discovery offers a field to type a neighborhood/address and, if set, uses the profile city as default

### Requirement: Location is coarsened before leaving the backend
The system SHALL round coordinates to 3 decimal places (about 100 m) before sending them to any external provider.

#### Scenario: Provider receives coarse location
- **WHEN** the backend calls the place provider
- **THEN** the coordinates sent have at most 3 decimal places

### Requirement: Location is never persisted
The system SHALL NOT store the user's coordinates in the database, application logs, traces or caches keyed by user.

#### Scenario: Logs and traces
- **WHEN** a discovery or search request is processed
- **THEN** no latitude or longitude appears in logs or trace attributes

#### Scenario: Cache content
- **WHEN** discovery results are cached
- **THEN** the cache key contains only an area cell and query, never a user identifier

### Requirement: Transparency
The system SHALL list the place-data provider as a processor of approximate location in the privacy policy.

#### Scenario: Privacy policy
- **WHEN** a user opens the privacy policy
- **THEN** it states that approximate location is sent to the provider to find nearby places and is not stored
