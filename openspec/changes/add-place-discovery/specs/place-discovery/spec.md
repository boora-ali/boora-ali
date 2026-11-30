# Spec Delta

## Purpose

Lets a signed-in user discover food places around them every time they open the app, ranked by their own taste and grouped into themed bundles, without ever generating a provider bill.

## ADDED Requirements

### Requirement: Discovery is the authenticated home
The system SHALL show the discovery screen as the landing page for authenticated users, with a bundle strip on top and a map of nearby discovered places below.

#### Scenario: Login lands on discovery
- **WHEN** a user logs in successfully
- **THEN** the app navigates to the discovery screen instead of the diary list

#### Scenario: Diary remains reachable
- **WHEN** the user taps the diary tab
- **THEN** the diary list opens with a compact "Around you" bundle strip at the top

### Requirement: Nearby candidates on open
The system SHALL fetch food places within a default radius of 2 km around the user's approximate location each time the discovery screen opens.

#### Scenario: Open with location
- **WHEN** the discovery screen opens and an approximate location is available
- **THEN** the map centers on that location and shows pins for nearby food places within 2 km

#### Scenario: No places found
- **WHEN** the provider returns no places for the area
- **THEN** the screen shows an empty state suggesting the user widen the area or search elsewhere

### Requirement: Search this area
The system SHALL offer a "Search this area" action after the user moves the map, and SHALL only query for the visible area when that action is used.

#### Scenario: Pan does not trigger search
- **WHEN** the user pans or zooms the map
- **THEN** no new discovery request is sent and a "Search this area" button appears

#### Scenario: Search visible area
- **WHEN** the user taps "Search this area"
- **THEN** pins and bundles are refreshed for the visible map area

### Requirement: Taste-based ranking
The system SHALL rank candidates per user using taste match, rating signal, distance, price match and social signal, so different users in the same area can see different orderings.

#### Scenario: Preferred category ranks higher
- **GIVEN** a user whose visited places are mostly steakhouses rated 4 or more
- **WHEN** discovery returns a steakhouse and a sushi place at similar distance
- **THEN** the steakhouse is ranked above the sushi place

#### Scenario: Would-not-return lowers similar places
- **GIVEN** a user who marked places of a category as "would not return"
- **WHEN** discovery returns places of that category
- **THEN** those places receive a lower taste score than neutral categories

#### Scenario: Missing rating does not exclude
- **WHEN** a candidate has no rating from friends or the community
- **THEN** it is still ranked using the remaining signals

### Requirement: Already-saved places are marked
The system SHALL mark discovered places that already exist in the user's diary and SHALL exclude them from bundles.

#### Scenario: Linked place
- **GIVEN** the user saved a place with the same external id
- **WHEN** that place appears in discovery
- **THEN** its pin is shown as "in your diary" and it does not appear in any bundle

#### Scenario: Manually created place nearby
- **GIVEN** the user has a manually created place with a similar name within 50 m of a candidate
- **WHEN** discovery runs
- **THEN** the candidate is treated as already in the diary

### Requirement: Bundles
The system SHALL group ranked candidates into themed bundles: "Your kind of place", "Because you liked X", "Open now", "Friends have been here", "Something different" and "Meat".

#### Scenario: Bundle needs at least three places
- **WHEN** a bundle would contain fewer than 3 places
- **THEN** that bundle is not shown

#### Scenario: Because you liked X names the source
- **GIVEN** the user's best-rated visited place is a pizzeria named "Forno Bom"
- **WHEN** discovery finds other pizzerias nearby
- **THEN** a bundle titled with "Forno Bom" lists them

#### Scenario: Something different avoids the bubble
- **WHEN** the "Something different" bundle is built
- **THEN** it only contains cuisines or categories the user has never visited

#### Scenario: Meat bundle
- **WHEN** steakhouses, barbecue places or butchers are nearby
- **THEN** they are grouped in the "Meat" bundle

#### Scenario: Bundle order is personal
- **WHEN** bundles are displayed
- **THEN** they are ordered by the average score of their places, highest first

### Requirement: Cold start bundles
The system SHALL show generic bundles ("Open now", "Meat", "Most saved in Boora Ali") to users without visited places.

#### Scenario: New user
- **GIVEN** a user with no visited places
- **WHEN** discovery opens
- **THEN** taste-based bundles are hidden and the generic bundles are shown

### Requirement: Label filters
The system SHALL let the user filter discovered places by labels: vegan/vegetarian, cuisine, open now, friends have been here and your kind of place.

#### Scenario: Vegan filter
- **WHEN** the user enables the vegan chip
- **THEN** only places tagged vegan or vegetarian remain on the map and in bundles

#### Scenario: Open now with unknown hours
- **WHEN** the user enables "open now" and a place has no opening hours data
- **THEN** that place is hidden while the filter is active

### Requirement: Social signal requires a follow relationship
The system SHALL show "Friends have been here" and friends' rating only from users the viewer follows whose profile is public; when no follow relationship exists in the system, these signals and the matching bundle and chip SHALL be hidden.

#### Scenario: Private friend
- **GIVEN** a followed user whose profile is private saved the same place
- **WHEN** discovery shows the place
- **THEN** that user is not counted in "Friends have been here"

### Requirement: Community rating is anonymous and thresholded
The system SHALL show a community rating for a discovered place only when at least 3 distinct users rated it, and SHALL never reveal who rated it.

#### Scenario: Too few ratings
- **WHEN** only 2 users rated a place
- **THEN** no community rating is shown or used in ranking

### Requirement: Provider attribution
The system SHALL display the place-data provider attribution on every screen that shows discovered places.

#### Scenario: Map attribution
- **WHEN** the discovery map is displayed
- **THEN** the provider and OpenStreetMap attribution are visible

### Requirement: Zero-cost guardrails
The system SHALL stop calling the external provider once its own daily call budget is reached, and SHALL throttle discovery requests per user.

#### Scenario: Daily budget reached
- **WHEN** the daily provider budget is exhausted
- **THEN** discovery responds with a "resting" state, the app shows "Discovery is resting until tomorrow" and offers the diary

#### Scenario: Shared area cache
- **GIVEN** a user discovered an area less than the cache lifetime ago
- **WHEN** another user discovers the same area
- **THEN** results are served without a new provider call

#### Scenario: Per-user throttle
- **WHEN** a user exceeds the per-user discovery rate
- **THEN** the request is rejected with a rate-limit response and the app shows the last loaded results

#### Scenario: Provider unavailable
- **WHEN** the provider times out or errors
- **THEN** the app shows a friendly error with retry and the diary remains usable
