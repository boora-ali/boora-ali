# Design

## Context

- Frontend already ships MapLibre GL (`maplibre-gl`) with a diary map in `PlacesPage`, `LocationPicker`, `MapModal`, and Nominatim geocoding in `frontend/src/services/geocoding.service.ts`.
- `Place` (`backend/places/models.py`) is user-owned, has `latitude`/`longitude`/`coords_status`, M2M categories via `PlaceCategory`, status (`want_to_visit`, `visited`, `favorite`, `would_not_return`). `Visit` has `overall/environment/service_rating`; `VisitItem` has `price`.
- Valkey is the Django cache (`CACHES` in `config/settings.py`); throttling uses `core/throttles.py::CachedScopedRateThrottle` with `DEFAULT_THROTTLE_RATES`.
- No follow/public-profile model exists in code yet (`specs/feat-feed-amigos.md`, `specs/feat-perfil-publico.md` are plans).
- Constraint from the user: < 20 users, **no billing surprises**, discovery on **every** app open.

## Goals / Non-Goals

**Goals:**
- Discovery + search behind a provider-agnostic interface so the source can be swapped (Overpass, local catalog, Google) without touching ranking/UI.
- Worst-case provider cost = $0 by construction.
- Ranking explainable from the user's own data (no ML).

**Non-Goals:**
- Storing an external place catalog in Postgres.
- Google Maps / Google Places in this change.
- Replacing the diary map or Nominatim geocoding in the place form.
- Building the follow/feed feature.

## Decisions

### D1. Provider: Geoapify Places (free plan), not Google / Overpass / local catalog
- Free plan: 3,000 credits/day, 1 credit per 20 places, commercial use allowed with attribution, results may be cached/stored. No card on the account → nothing can be billed.
- Alternatives: **Google Places** — best data (rating/price) but Enterprise fields have ~1,000 free calls/month, ToS forbids caching content and requires a Google basemap → unpredictable cost with "discover on every open". **Overpass** — free but slow, rate-limited public servers. **Local catalog (Overture/Foursquare OS)** — free, fast, but adds import job + PostGIS + stored data the user did not want for the MVP.
- Trade-off: no public rating. Rating signal comes from friends/community (D5).
- **Nominatim** (already used for geocoding) was considered for discovery and rejected: public usage policy caps at ~1 req/s, forbids autocomplete and systematic/heavy use, returns max 40 unsorted results and has no combined category+radius filter. Self-hosting is too heavy for < 20 users. Nominatim stays as the geocoder for the location fallback (typed neighborhood/address, one call per manual entry) via the existing `geocoding.service.ts`.

### D2. `PlaceSource` adapter + normalized `Candidate`
- `discovery/sources/base.py`: `PlaceSource.nearby(cell, radius, categories, conditions)`, `.search_name(bbox, text)`; returns `Candidate(external_source, external_id, name, lat, lng, address, categories[], cuisine[], diet{vegan,vegetarian}, opening_hours, raw_category)`.
- `GeoapifySource` is the only implementation now. Phase 2 can add `OverpassSource` as a fallback or `GooglePlacesSource` for enrichment.

### D3. Backend endpoints (new `discovery` app)
- `GET /api/discovery/?lat&lng[&bbox][&labels]` → `{ status: "ok"|"resting", places: [...scored], bundles: [{key, title, params, place_ids}] }`.
- `GET /api/discovery/search/?q&bbox[&labels]` → `{ diary: [...], around: [...], external_status }`.
- `POST /api/discovery/save/` `{external_source, external_id}` → creates/returns user's `Place` (re-fetches details from cache/provider server side; never trusts client-sent name/coords blindly).
- Frontend never sees the Geoapify key; Django proxies everything. Map tiles keep using the current MapLibre style.

### D4. Cache and cost guardrails (Valkey)
- Coordinates rounded to 3 decimals (privacy) then mapped to **geohash precision 6** (~1.2 km cell). Nearby query = center cell + radius 2 km; cache key `disc:v1:{geohash6}:{categories_hash}` TTL 6 h. Search key `disc:s:v1:{bbox_rounded}:{normalized_q}` TTL 6 h.
- Cached payload = provider candidates only (shared, no user data). Ranking runs per request, uncached.
- **Own daily budget**: `INCR disc:budget:{YYYY-MM-DD}` before each provider call; hard stop at `DISCOVERY_DAILY_CREDIT_BUDGET` (default 2,500 < 3,000). Exceeded → `status: "resting"`.
- **Per-user throttle**: new scopes `discovery: 60/day`, `discovery_search: 120/day` on `CachedScopedRateThrottle`.
- Provider timeout 4 s; errors → `status: "unavailable"` (no exception page).
- Alternative considered: Celery precompute per user — rejected, location is per-open and must not be stored.

### D5. Ranking (pure function, unit-testable)
```
score = 0.35*taste + 0.25*rating + 0.20*distance + 0.10*price + 0.10*social
```
- **taste**: per-user category/cuisine weight = Σ over user's places (visited/favorite) of `overall_rating` normalized, ×1.5 for `favorite`, + repeat-visit bonus (log of visit count); `would_not_return` contributes negative weight. Profile computed from DB per request (cheap at this scale), memoized in Valkey per user 1 h, invalidated on visit/place save.
- **rating**: friends' avg (when follow exists) > community avg (≥3 distinct raters, anonymous) > 0.
- **distance**: `1 - d/radius`, clipped.
- **price**: closeness of community median `VisitItem` price sum per visit to user's median; 0.5 neutral when unknown.
- **social**: count of followed public users who saved the place (log-scaled); 0 while no follow model.
- Weights live in settings for tuning.

### D6. Category mapping
- Static table `discovery/category_map.py`: Geoapify categories (`catering.restaurant.steak_house`, `catering.restaurant.barbecue`, `commercial.food_and_drink.butcher`, `catering.cafe`, …) ↔ Boora Ali `Category` slugs ↔ cuisine labels ↔ pt-BR/en search terms ("churrasco", "picanha", "vegano", "pizza"…).
- Single source for: provider query, save mapping, search dictionary, "Meat" bundle definition.

### D7. Linking saved places
- `Place.external_source` (CharField 32, null) + `Place.external_id` (CharField 255, null); `UniqueConstraint(user, external_source, external_id, condition=external_id IS NOT NULL)`; index `(external_source, external_id)` for community/social aggregation.
- Already-in-diary for legacy manual places: name similarity (trigram/normalized, existing `pg_trgm` from perf-text-search-trigram) + distance < 50 m against the user's places with resolved coords in the result bbox.

### D8. Frontend
- New route `/descobrir` (private) becomes post-login redirect; bottom nav: Descobrir · Diário · (Coleções) · Conta.
- `DiscoveryPage`: location explainer → `navigator.geolocation` (coarse, `maximumAge` 5 min) → React Query `useDiscovery(cell)`; `BundleStrip` (horizontal scroll), MapLibre layer for discovered pins (distinct style from diary pins, clustering), `LabelChips`, `SearchBox` (debounce 400 ms, min 3), "Search this area" button on `moveend`.
- `PlacesPage` gets compact `BundleStrip` (lazy, does not block diary list).
- Attribution control: "Powered by Geoapify · © OpenStreetMap contributors".
- i18n keys in `locales/pt-BR` and `locales/en`.

### D9. Privacy
- Rounding happens in the **view** before any logging/tracing; OpenTelemetry span attributes exclude query params for discovery URLs (custom sanitizer); access logs for `/api/discovery/` strip query string.
- Bundle titles like "Because you liked X" only use the viewer's own places.

## Risks / Trade-offs

- [OSM coverage in Manaus is patchy; vegan/opening_hours tags often missing] → empty-bundle hiding, "unknown hours" excluded only when filter active, phase 2 Google-on-tap enrichment or local catalog.
- [No public rating at launch; most candidates rank by taste+distance only] → acceptable for MVP; community rating grows with use.
- [Geoapify over-quota behavior unclear (429 vs soft limit)] → own budget counter at 2,500/day guarantees we stop first.
- [Changing home route surprises existing users] → keep `/places` deep links working; diary one tap away.
- [Taste profile cold start] → generic bundles for users with no visits.
- [Name+distance dedupe false positives] → 50 m and high similarity threshold; worst case a place shows as "in your diary" incorrectly; user can still save via search.
- [Free plan terms may change] → `PlaceSource` adapter makes swapping provider a contained change.

## Migration Plan

1. Deploy migration adding nullable `external_source`/`external_id` + constraint (no backfill needed).
2. Deploy backend `discovery` app behind setting `DISCOVERY_ENABLED` (default off in prod until key configured).
3. Deploy frontend with `/descobrir`; post-login redirect to `/descobrir` only when backend reports discovery enabled.
4. Update privacy policy page before enabling in prod.
- Rollback: set `DISCOVERY_ENABLED=false` → redirect reverts to `/places`; nullable columns are harmless.

## Open Questions

- Exact cache TTL (6 h) and budget numbers may be tuned after a week of real usage.
- Visual design of discovered pins vs diary pins (handled in implementation with `/impeccable`, does not change specs).
