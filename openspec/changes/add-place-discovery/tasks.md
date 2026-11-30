# Tasks

## 1. Setup

- [ ] 1.1 Create Geoapify free-plan account (no card), add `GEOAPIFY_API_KEY`, `DISCOVERY_ENABLED`, `DISCOVERY_DAILY_CREDIT_BUDGET` to `backend/.env*.example` and `config/settings.py`; verify `python manage.py check` passes
- [x] 1.2 Create `discovery` Django app, register in `INSTALLED_APPS`, wire `/api/discovery/` in `config/urls.py`; verify app loads and an empty test module runs under pytest
- [x] 1.3 Add throttle scopes `discovery` and `discovery_search` to `DEFAULT_THROTTLE_RATES`; verify settings test asserts the scopes exist

## 2. Place external link (discovered-place-saving)

- [x] 2.1 Add `external_source` / `external_id` to `Place` with conditional `UniqueConstraint(user, external_source, external_id)` and index; verify migration applies and a model test proves duplicate per user fails while two users succeed
- [x] 2.2 Expose `external_source` / `external_id` read-only in place serializers and `frontend/src/types/place.ts`; verify serializer test and `tsc` pass

## 3. Provider adapter and category map

- [x] 3.1 Implement `Candidate` dataclass and `PlaceSource` interface; verify unit test with a fake source
- [x] 3.2 Implement `discovery/category_map.py` (Geoapify categories ↔ Boora Ali categories ↔ cuisine labels ↔ pt-BR/en terms, incl. Meat group and vegan/vegetarian conditions); verify table-driven tests for "churrasco", "vegano", "pizza", unknown term
- [x] 3.3 Implement `GeoapifySource.nearby` and `.search_name` (httpx, 4 s timeout, coordinates rounded to 3 decimals, field normalization, pagination by 20); verify tests with recorded fixtures (no network) incl. timeout and error mapping

## 4. Cost guardrails and privacy plumbing

- [x] 4.1 Implement geohash-6 area cache and search cache in Valkey (keys without user id, TTL 6 h); verify tests that a second request for the same cell does not call the source
- [x] 4.2 Implement daily budget counter (`INCR` per provider call, stop at budget → `resting`); verify test that call N+1 returns `resting` without hitting the source
- [x] 4.3 Strip lat/lng/bbox/q from logs and OpenTelemetry span attributes for `/api/discovery/*`; verify test capturing log records and span attributes contains no coordinates

## 5. Taste profile and ranking (place-discovery)

- [x] 5.1 Implement taste profile from user's places/visits (rating-weighted categories, favorite boost, would_not_return negative, repeat-visit bonus, median price) with 1 h per-user memo invalidated on place/visit save; verify unit tests for each signal
- [x] 5.2 Implement community rating (≥3 distinct raters, anonymous) and social signal (returns 0 when no follow model exists); verify tests for threshold and privacy
- [x] 5.3 Implement pure `score(candidate, profile, context)` with weights from settings; verify scenario tests: preferred category ranks higher, would-not-return lowers, missing rating still ranked
- [x] 5.4 Implement already-in-diary detection (external id match + trigram name similarity within 50 m); verify tests for linked, legacy-nearby and far-away cases

## 6. Bundles and discovery endpoint

- [x] 6.1 Implement bundle builders (your kind of place, because you liked X, open now, friends have been here, something different, meat, cold-start set) with min-3 rule, saved-place exclusion and score ordering; verify one test per bundle scenario in the spec
- [x] 6.2 Implement opening-hours "open now" evaluation (OSM `opening_hours` subset, America/Manaus tz) and label filters; verify tests incl. unknown hours hidden when filter active
- [x] 6.3 Implement `GET /api/discovery/` (lat/lng or bbox, labels) returning places + bundles + status (`ok`/`resting`/`unavailable`), auth required, throttled; verify API tests for each status, throttle 429 and unauthenticated 401

## 7. Search endpoint (place-search)

- [x] 7.1 Implement `GET /api/discovery/search/` (diary results first via existing trigram search, then dictionary → category search or name search within bbox, min 3 chars, filters + ranking applied, shared guardrails); verify API tests for diary-first, cuisine term, diet term, name term, results inside bbox, budget exhausted keeps diary results

## 8. Save endpoint

- [x] 8.1 Implement `POST /api/discovery/save/` resolving candidate server-side, creating `Place` (want_to_visit, mapped category, coords resolved) or returning existing one; verify tests for create, duplicate returns existing, unmapped category, other user cannot read
- [x] 8.2 Document discovery endpoints in `docs/architecture.md`; verify documented request examples match the API tests

## 9. Frontend discovery

- [x] 9.1 Add `discovery.service.ts` + React Query hooks (`useDiscovery`, `useDiscoverySearch`, `useSaveDiscovered`) and types; verify unit tests with MSW/mocks
- [x] 9.2 Location flow: explainer screen, `navigator.geolocation`, denied fallback (neighborhood/address via geocoding or profile city); verify component tests for granted, denied and fallback
- [x] 9.3 `DiscoveryPage` at `/descobrir`: MapLibre discovered-pin layer (distinct from diary pins, clustering, "in your diary" marker), attribution, "Search this area" on `moveend`; verify tests that pan shows button without request and tap triggers request
- [x] 9.4 `BundleStrip` + bundle cards with Save action and empty/resting/unavailable states; verify tests for min-3 hiding, resting message, save marks card as in diary
- [x] 9.5 `LabelChips` (vegan, cuisine, open now, friends, your kind of place; friends chip hidden when unsupported) wired to queries; verify tests
- [x] 9.6 `SearchBox` (debounce 400 ms, min 3 chars, "In your diary" / "Around you" sections); verify tests for short input no request and section order
- [x] 9.7 Make `/descobrir` the post-login redirect when discovery is enabled, add nav tab, add compact "Around you" strip to `PlacesPage` (lazy); verify routing tests and existing `PlacesPage` tests still pass
- [x] 9.8 Add `pt-BR` and `en` i18n strings for all new UI; verify i18n key test / no missing-key warnings
- [ ] 9.9 Design pass with `/impeccable` on discovery screen per DESIGN.md; verify screenshots on mobile width reviewed

## 10. Compliance

- [x] 10.1 Update privacy policy page and `specs/compliance-lgpd-transparency.md` to list Geoapify as processor of approximate location (not stored); verify privacy page test renders the new text

## 11. Integration checks

- [x] 11.1 Run backend `pytest`, `ruff`, frontend `npm test`, `npm run lint`, `npm run build`; verify all pass
- [ ] 11.2 Manual check in dev with real key: open app → discovery loads, bundles shown, search works, save creates place, budget counter increments, no coordinates in logs/Jaeger

## Workflow follow-up

- Enable `DISCOVERY_ENABLED` in prod only after privacy policy update is deployed.
- Archive the change after review.
