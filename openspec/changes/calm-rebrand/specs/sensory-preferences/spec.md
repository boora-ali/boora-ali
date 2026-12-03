# Spec Delta

## Purpose

Let users lower the sensory load of the interface, both automatically through the operating system's reduce-motion setting and explicitly through an in-app calm mode, so that the app stays comfortable for autistic and other neurodivergent users.

## ADDED Requirements

### Requirement: Honor OS reduced motion
When the operating system or browser reports a reduced-motion preference, the app SHALL disable non-essential animations and transitions. This includes entrance animations, hover lifts, shimmer skeletons, Lottie animations, and animated map fly-to. Required state changes SHALL appear instantly instead of animating.

#### Scenario: OS reduce motion on
- **WHEN** the browser matches `prefers-reduced-motion: reduce`
- **THEN** no element animates position, scale, or opacity over time, and loading skeletons render as static placeholders

### Requirement: Calm mode setting
The Account page SHALL offer a "Calm mode" switch with a one-line description. When calm mode is on, the app SHALL:
- apply every reduced-motion behavior, whatever the OS setting
- hide purely decorative imagery (landing illustrations, Lottie states, decorative empty-state art) and replace it with plain text
- render the primary color at reduced saturation

#### Scenario: Turning calm mode on
- **WHEN** the user switches calm mode on in Account
- **THEN** the change applies immediately on the current page, without a reload

#### Scenario: Content images unaffected
- **WHEN** calm mode is on
- **THEN** user content photos (places, visits, collections) are still shown

### Requirement: Calm mode persistence
The calm-mode choice SHALL persist on the device across reloads and sessions. It SHALL be applied before first paint, so a calm-mode user never sees a flash of animation or of the full-saturation theme. It SHALL NOT be sent to the server.

#### Scenario: Reload with calm mode on
- **WHEN** a user with calm mode on reloads any page
- **THEN** the page renders in calm mode from the first frame

#### Scenario: New device
- **WHEN** the same account signs in on another device
- **THEN** calm mode is off there until the user enables it on that device

### Requirement: Calm mode independent of dark mode
Calm mode and dark mode SHALL be independent switches, and all four combinations SHALL be supported.

#### Scenario: Calm and dark together
- **WHEN** both calm mode and dark mode are on
- **THEN** the dark palette is used with reduced-saturation primary and no motion
