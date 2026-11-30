# Proposal

## Why

Boora Ali only knows places the user typed in by hand. There is no way to find new spots around you that match your taste — you open the app, see your diary, and have to go elsewhere (Google Maps, Instagram) to discover where to go next. We want discovery to happen every time the app opens, ranked by what the user already loved, at zero cost and without leaking location.

## What Changes

- New **discovery home** (`/descobrir`): on open, the app gets the user's approximate location, fetches nearby food places from an external provider (Geoapify, OSM-based, free plan) and shows them on the existing MapLibre map plus a strip of themed **bundles** ("Your kind of place", "Because you liked X", "Open now", "Friends have been here", "Something different", "Meat").
- **BREAKING (navigation):** authenticated users land on `/descobrir` instead of `/places`. The diary moves to a tab and gets a compact "Around you" strip.
- **Taste ranking**: candidates are scored by the user's own history (visited categories weighted by rating, favorite/would-not-return status, typical price, repeat visits), rating signal from friends/community when available, distance and social signal.
- **Labels / filter chips**: vegan/vegetarian, cuisine, open now, friends have been here, your kind of place.
- **Search area**: fixed radius around the user on open; "Search this area" button after panning.
- **Unified search box**: user's own diary results first, then external results (category/cuisine via a pt-BR dictionary, otherwise by name).
- **Save discovered place**: creates the user's own private `Place` linked to the external place id; duplicates are blocked and already-saved places are marked in discovery.
- **Cost guardrails**: shared cache by area, own daily provider-call budget, per-user throttle, graceful "discovery is resting" state. Provider runs on a free plan with no card → no bill possible.
- **Location privacy (LGPD)**: coordinates rounded to ~100 m before leaving the backend, never persisted or logged; privacy policy lists the provider.

Out of scope (phase 2): "New in the area" label, "In your price range" label, Google rating on tap, local place catalog (Overture/Foursquare OS), consumable→cuisine inference, collaborative filtering.

## Capabilities

### New Capabilities
- `place-discovery`: finding nearby places from an external provider, ranking them by the user's taste, grouping them into bundles and filtering them by labels, including cost/availability guardrails.
- `place-search`: unified text search across the user's diary and external places within the visible map area.
- `discovered-place-saving`: turning a discovered external place into the user's own diary place, linked by external id, with duplicate protection.
- `discovery-location-privacy`: how the user's location is requested, reduced, transmitted and (not) stored for discovery and search.

### Modified Capabilities
<!-- No existing OpenSpec capabilities yet (openspec/specs is empty). Legacy docs in /specs are not OpenSpec capabilities. -->

## Impact

- **Backend**: new `discovery` Django app (provider client, ranking, bundles, search, views, throttles); `Place` gains `external_source` / `external_id` + migration; Valkey used for area cache and daily budget counter; new setting `GEOAPIFY_API_KEY`; Jaeger spans must mask coordinates.
- **Frontend**: new `/descobrir` route as post-login home, bundle strip component, map pins/clusters for discovered places on MapLibre, label chips, unified search box, location permission explainer, save action; `/places` gets an "Around you" strip; i18n strings in `pt-BR` and `en`.
- **External dependency**: Geoapify Places + Geocoding APIs (free plan, attribution required on the map).
- **Docs/compliance**: privacy policy and `specs/compliance-lgpd-transparency.md` updated to list Geoapify as location processor; supersedes the location-agnostic approach in `specs/feat-recomendacoes.md`.
- **Dependency on social layer**: "friends have been here" and friends' rating require a follow relationship; they stay hidden until that exists.
