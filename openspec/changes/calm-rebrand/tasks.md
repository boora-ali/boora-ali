# Tasks

## 1. Design tokens and base styles

- [x] 1.1 Replace the light and dark token values in `frontend/src/index.css` per design D1, set `--radius` to 1rem, delete `--color-shadow`, and recompute the shadcn HSL variables. Verify with `npm run build` passing and `grep -- "--color-shadow" src` returning nothing.
- [x] 1.2 Set `--font-sans` to DM Sans, set body `font-weight: 400` and base 16px, and remove `--font-fraunces` and the `font-feature-settings`. Verify the computed body font is DM Sans 400 in the browser.
- [x] 1.3 Remove the `body::after` grain overlay and the `#root` fade-in animation. Verify that no full-page overlay element exists in DevTools and that route changes show no fade.
- [x] 1.4 Add a test that checks the WCAG contrast (≥4.5:1) of the text-vs-background, primary-foreground-vs-primary and muted-vs-surface pairs in light, dark and calm, and adjust hex values until it passes. Verify that the test is green.

## 2. Shared primitives and building blocks

- [x] 2.1 Restyle the shadcn primitives in `frontend/@/components/ui/` (button variants primary/secondary/ghost, card, input, textarea, select, dialog, sheet, dropdown-menu, popover, switch, badge, calendar) to the soft-surface rules. Verify that `button.test.tsx` passes and a visual check in light and dark.
- [x] 2.2 Restyle the `src/components/ui/` wrappers (BackButton, Badge, DatePicker, DateTimePicker, EmptyState, FormSection, LanguageToggle, DarkModeToggle, LocationPicker, MapModal, PaginationDots, RatingInput, ResponsiveCardCarousel, StatusPanel, context-menu). Verify that their tests pass.
- [x] 2.3 Add `PageHeader` (D8). Verify with a unit test that it renders the title, description and at most one primary action.
- [x] 2.4 Add `OverflowMenu` (D8), with destructive items last and separated. Verify with a unit test of item order, keyboard open and close, and Escape.
- [x] 2.5 Add a `Skeleton` that is static under reduced motion or calm mode, and replace the dim-plus-spinner in `PageState`, `SectionLoading` and `LoadingState`. Verify with the `SectionLoading.test.tsx` update plus a new skeleton test.
- [x] 2.6 Add `ConfirmDialog` (Cancel autofocus, at most two actions, Escape closes, focus returns to the trigger). Verify with a unit test for focus and Escape.
- [x] 2.7 Add the Vitest guard test that fails if `border-[3px]`, `shadow-[` together with `--color-shadow`, `font-fraunces`, `font-black` or `uppercase` appear in `src/**/*.{tsx,css}` or `@/components/ui/**`. Verify that it fails now and passes after group 6.

## 3. App shell (app-navigation)

- [x] 3.1 `TopNav`: mark plus the "Boora Ali" wordmark in sentence case, three destinations with a soft active pill and `aria-current`, and a hairline separator. Verify with a `Navigation.test.tsx` assertion on `aria-current` and the absence of `uppercase`.
- [x] 3.2 `BottomNav`: three items with icon and label always visible. Verify with a test that the labels render at mobile width.
- [x] 3.3 `AccountMenu`: click-only, with the fixed order Conta, Lixeira, Aparência (dark, calm), Idioma, Sair (separated). Verify with an `AccountMenu.test.tsx` order assertion.
- [x] 3.4 `NotificationBell`: static badge with no animation classes. Verify with a test.
- [x] 3.5 `Footer`: muted plain links, legal links kept; restyle `BotpressChatToggle` and `FeedbackButton` to quiet controls. Verify that `Footer.test.tsx` and `FeedbackButton.test.tsx` pass.
- [x] 3.6 `BackButton` `fallback` prop (D13), and remove every "Início" sibling button. Verify with `BackButton.test.tsx` covering both the fallback and history paths, and that `grep -rn "Início" src/routes` returns no back-bar usage.

## 4. Feedback and dialogs

- [x] 4.1 `Toaster`: `visibleToasts={1}`, 4000ms, fixed position, calm skin, static icon under reduced motion (D11). Verify with a test that two toasts in quick succession leave one visible.
- [x] 4.2 Standardize error states to one or two plain sentences plus one "Tentar de novo"; update `utils/form-api-error.ts` messages to plain wording. Verify with a `PlacesPage.test.tsx` error-state assertion.
- [x] 4.3 Replace the ad-hoc delete dialogs in `AccountPage`, `CollectionDetailPage`, `PlaceDetailPage`/visit rows and `TrashPage` with `ConfirmDialog`. Verify that the page tests assert Cancel has initial focus.
- [x] 4.4 Make the Botpress assistant opt-in only: no auto-open, no launcher animation. Verify manually and with a test that the widget is not mounted until it is toggled.

## 5. Forms (form-experience)

- [x] 5.1 `CharacterCount` hidden below 80% of max (D10). Verify with a unit test at 10/200 (hidden) and 170/200 (shown).
- [x] 5.2 Build the searchable select (D9; place category is multi-choice) and use it for the place category in `PlaceForm`. Verify with a `PlaceForm.test.tsx` case that types to filter and selects with the keyboard.
- [x] 5.3 `PlaceForm`: sections "Sobre o lugar" and "Localização" with descriptions, Instagram marked "(opcional)", and one "Salvar lugar" button that stays reachable on mobile. Verify that `PlaceForm.test.tsx` passes and a mobile visual check.
- [x] 5.4 `VisitForm` and `VisitItemForm`: same rules, with "Salvar visita" and "Salvar item". Verify that their tests pass.
- [x] 5.5 Collection create and edit, account profile, password, and feedback modal forms: same rules. Verify that the page tests pass.
- [x] 5.6 Validation timing (on submit, then on change for invalid fields), inline message with icon, focus on the first invalid field, and values kept on server error. Verify with a `PlaceForm.test.tsx` case for a missing name (focus plus message) and a server-error case (values retained).
- [x] 5.7 `UnsavedChangesProvider` plus `requestLeave` wired into BackButton, Cancel, TopNav, BottomNav and AccountMenu (D12). Verify with a test that a dirty form followed by Voltar opens the dialog, and that "Continuar editando" stays on the page.

## 6. Pages (page-layouts, screen-focus)

- [x] 6.1 `PlacesPage`: `PageHeader` "Meu diário" plus "Novo lugar", the "Perto de você" banner reduced to a text link, no duplicate Coleções button, neutral and active status chips, and the "Ver no mapa"/"Ver em lista" toggle. Verify with `PlacesPage.test.tsx` (one primary, chips, no banner).
- [x] 6.2 `PlaceCard`: photo-first, name plus one meta line, map and Instagram buttons removed. Verify with a `PlaceCard.test.tsx` assertion of no map button.
- [x] 6.3 `PlaceDetailPage`: cover, name plus status, "Adicionar visita" primary plus an `OverflowMenu` (Compartilhar, Adicionar à coleção, Editar, Excluir), then Sobre (address plus "Abrir no mapa", Instagram, notes), Resumo, and Visitas with per-row `OverflowMenu`, using skeleton loading. Verify with `PlaceDetailPage.test.tsx` (two controls in the title area, map link in Sobre).
- [x] 6.4 `NewPlacePage`, `EditPlacePage`, `NewVisitPage` and `EditVisitPage`: a 640px column, single Voltar, `PageHeader`. Verify that their tests pass.
- [x] 6.5 Discovery (`DiscoveryPage`, `LocationFlow`, `AroundYouStrip`, `BundleStrip`, `SearchBox`, `DiscoveryMap`): consent card with one primary and one secondary, photo-first results, at most two strips. Verify that `discovery.test.tsx` passes.
- [x] 6.6 `CollectionListPage` and `CollectionDetailPage`: photo-first collection cards, "Nova coleção" primary, detail actions in an `OverflowMenu`. Verify with an added test for the overflow menu.
- [x] 6.7 `AccountPage`: sections Perfil (avatar ≤96px), Aparência (dark, calm, language), Segurança, Privacidade e dados, and Zona de risco (last). Verify with an `AccountPage.test.tsx` assertion on section order.
- [x] 6.8 `TrashPage`: retention sentence, deletion date, Restaurar per row, permanent delete via `ConfirmDialog`. Verify that `TrashPage.test.tsx` passes.
- [x] 6.9 Landing: replace `NeoBrutalistHero` with `CalmHero` (D14), rewrite `LandingPage.css`, use the tagline "Seu diário de lugares", one "Criar meu diário" plus a secondary "Entrar", at most four sections, illustrations marked `data-decorative`. Verify that `LandingPage.test.tsx` passes (no "Vá. Viva. Guarde.").
- [x] 6.10 Auth (`LoginPage`, `RegisterPage`, `VerifyEmailPage`, `AuthPage.css`, `GoogleSignInButton`, `TurnstileWidget`, `TermsAcceptModal`): a 420px column, one primary, Google as secondary after "ou". Verify that the auth tests pass.
- [x] 6.11 `SharePage` and `CollectionSharePage`: read-only detail layout plus one "Criar meu diário". Verify that `SharePage.test.tsx` passes with no edit controls.
- [x] 6.12 `PrivacyPolicyPage` and `TermsOfUsePage`: about 70ch column, line-height 1.6, sentence-case headings, a table of contents. Verify that `PrivacyPolicyPage.test.tsx` passes.
- [x] 6.13 `NotFoundPage`: one sentence plus one context-aware button. Verify with a new test for the signed-in and signed-out targets.
- [x] 6.14 `PwaInstallButton`, `ImageWithSpinner` and `LottieState`: calm styling, with the Lottie marked decorative. Verify that their tests pass and the guard test from 2.7 is green.

## 7. Sensory preferences

- [x] 7.1 `useCalmMode` hook (`localStorage["boora:calm"]`, `html[data-calm]`) plus a `useReducedMotion` helper (OS or calm). Verify with unit tests for persistence and the truth table.
- [x] 7.2 Inline pre-paint script in `frontend/index.html` for `dark` and `data-calm`, and add its sha256 to the nginx CSP `script-src`. Verify that a reload shows no flash and there is no CSP violation in the docker build.
- [x] 7.3 CSS for reduced motion and calm mode (no animation or transition, `[data-decorative]` hidden, desaturated primary). Verify with DevTools reduced-motion emulation that shimmer and hover lifts stop.
- [x] 7.4 `LottieState`, `PlacesMap` fly-to and `DiscoveryMap` fly-to honor `useReducedMotion`. Verify with a test asserting the jump without animation.
- [x] 7.5 Calm-mode switch in the Account › Aparência section and in AccountMenu, with pt-BR and en strings. Verify with an `AccountPage.test.tsx` case that toggling sets `data-calm` immediately.

## 8. Brand mark and assets

- [x] 8.1 Author the new pin mark SVG (D5) and replace `public/bora-ali-mark.svg` and `public/favicon.svg`. Verify that it renders in TopNav, AccountMenu, TermsAcceptModal, Landing and the auth pages.
- [x] 8.2 Update `scripts/generate-icons.mjs` to the `#FBF8F5` background and regenerate `icon-192.png`, `icon-512.png` and `icon-maskable-512.png`. Verify visually, including the maskable safe zone.
- [x] 8.3 Update `scripts/generate-og-image.mjs` with the new palette, mark, DM Sans and tagline, and regenerate `og-image.png`. Verify the image visually.
- [x] 8.4 Manifest `theme_color`/`background_color` set to `#FBF8F5`, `description` updated to the new tagline, cache-busting on the icon URLs, and restyle `offline.html`. Verify that Lighthouse PWA installability passes.
- [x] 8.5 Update the brand casing and tagline in `index.html` meta, `public/llms.txt`, `llms-full.txt`, `schema.json` and the i18n titles. Verify that a grep for "BOORA ALI" and "Vá. Viva. Guarde." in `frontend/` (excluding node_modules) finds nothing.

## 9. Terminology

- [x] 9.1 Audit `locales/pt-BR` and `en` for synonyms of lugar, visita, coleção and diário and their actions, and consolidate them to one key per action reused across nav, header and empty state. Verify that `npm run test` is green and a grep for the removed synonyms finds nothing.

## 10. Verification

- [x] 10.1 Run `npm run lint`, `npm run test` and `npm run build` in `frontend/`, all passing.
- [ ] 10.2 Do a browser pass over all 18 routes in light, dark, calm and calm+dark, at desktop and mobile widths, against every spec scenario (one primary, no caps, no outlines, chips, overflow menus, skeletons, no motion in calm).
- [ ] 10.3 Run keyboard-only passes on the diary, place detail, place form and account (focus order, dialogs return focus, Escape closes menus). Verify with no blocked or trapped focus.

## Workflow follow-up

- After deploy: purge the Cloudflare cache for the root, manifest, icons and OG image, and re-run prerender.
- Archive this change with `openspec archive calm-rebrand` once merged.
