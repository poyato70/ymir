# Ymir Follow Mode Real User Reproduction

Date: 2026-06-02

Scope: ETAPA 11.4e - reproduce the real perceived Follow Mode bug and explain why the previous numeric validation was too narrow.

## Status

Do not mark the user experience as PASS yet.

The core camera delta algorithm works when tested from a clean canvas area, but the real interaction still has failure modes that make Follow feel stuck:

- Follow starts by snapping `controls.target` directly to the selected body with no transition or framing step.
- The camera then follows the moving target correctly, but the perceived orbit pivot changes abruptly.
- Dragging over UI overlays such as the FocusCard does not rotate the camera.
- The previous validation used clean canvas coordinates and did not prove that normal user gestures start on the canvas.
- Mobile has multiple Follow controls in the DOM and relies on bottom sheet/card state, so the test must ensure the visible card button and the `CameraRig` state agree.

## Instrumentation Added

Temporary development instrumentation was added to `apps/web/src/ui/SceneViewport.tsx`.

It exposes:

- `window.__YMIR_CAMERA_DEBUG__`
- `window.__YMIR_CAMERA_DEBUG_HISTORY__`
- `document.documentElement.dataset.ymirCameraDebug`
- `document.documentElement.dataset.ymirCameraDebugHistory`

Fields recorded:

- `timestamp`
- `mode`
- `selectedId`
- `followEnabled`
- `zoomedIn`
- `camera.position`
- `controls.target`
- `targetWorldPosition`
- `controls.enabled`
- `controls.enablePan`
- `controls.enableZoom`
- `controls.enableRotate`
- camera distance to target
- `userInteractionActive`
- `lastPointerEvent`
- `lastWheelEvent`

The dataset mirror was needed because the Browser plugin reads page state from an isolated context that could not see custom `window` properties reliably.

## Evidence Files

Raw evidence and screenshots:

- `docs/current-state/screenshots/follow-real-user-repro/desktop-repro-results.json`
- `docs/current-state/screenshots/follow-real-user-repro/mobile-repro-results.json`
- `docs/current-state/screenshots/follow-real-user-repro/overlay-rects-desktop.json`
- `docs/current-state/screenshots/follow-real-user-repro/overlay-rects-mobile.json`
- `docs/current-state/screenshots/follow-real-user-repro/blocked-overlay-drag-desktop.json`
- `docs/current-state/screenshots/follow-real-user-repro/desktop-earth-follow-overlay.png`
- `docs/current-state/screenshots/follow-real-user-repro/earth-01-selected.png`
- `docs/current-state/screenshots/follow-real-user-repro/earth-02-after-interactions.png`
- `docs/current-state/screenshots/follow-real-user-repro/saturn-01-selected.png`
- `docs/current-state/screenshots/follow-real-user-repro/saturn-02-after-interactions.png`
- `docs/current-state/screenshots/follow-real-user-repro/neptune-01-selected.png`
- `docs/current-state/screenshots/follow-real-user-repro/neptune-02-after-interactions.png`
- `docs/current-state/screenshots/follow-real-user-repro/mobile-earth-selected.png`
- `docs/current-state/screenshots/follow-real-user-repro/mobile-earth-after-interactions.png`
- `docs/current-state/screenshots/follow-real-user-repro/zoom-follow-after-interactions.png`

## Why The Previous Validation Passed

The previous validation was mathematically valid for one controlled path, but it did not model enough of the real UX.

It passed because:

- It selected Earth and interacted at a clean canvas coordinate.
- It measured target/camera deltas after Follow was already active.
- It did not test gestures that start over the FocusCard, timeline, mobile card, or bottom sheet.
- It did not check whether visible Follow buttons and `CameraRig` state agreed.
- It did not test Saturn, Neptune, mobile, or Zoom -> Follow as acceptance-blocking scenarios.
- It treated preserved offset as sufficient, but did not evaluate whether the initial target snap felt natural.

## Desktop Reproduction

Viewport observed by the Browser runtime: `1393x872` during the main desktop scenario.

### Earth

| Metric | Value |
| --- | --- |
| selectedId | `earth` |
| follow mode | `follow` |
| controls.enabled | `true` |
| enableRotate | `true` |
| enableZoom | `true` |
| enablePan | `true` |
| target moved during wait | `0.054810` |
| camera moved during wait | `0.054810` |
| controls target moved during wait | `0.054810` |
| offset drift while following | `0.000000` |
| drag angle change from clean canvas | `43.995725deg` |
| drag angle after next frame | `43.996270deg` |
| wheel distance delta | `-1.273878` |
| wheel next-frame drift | `0.000000` |

Clean-canvas interaction works for Earth.

### Saturn

| Metric | Value |
| --- | --- |
| selectedId | `saturn` |
| follow mode | `follow` |
| controls.enabled | `true` |
| enableRotate | `true` |
| enableZoom | `true` |
| enablePan | `true` |
| target moved during wait | `0.055441` |
| camera moved during wait | `0.055441` |
| controls target moved during wait | `0.055441` |
| drag angle change from clean canvas | `21.724924deg` |
| wheel distance delta | `-1.113751` |

Saturn did not show a target confusion with rings/moons in the clean-canvas test. The camera followed Saturn and remained rotatable when the gesture started on canvas.

### Neptune

| Metric | Value |
| --- | --- |
| selectedId | `neptune` |
| follow mode | `follow` |
| controls.enabled | `true` |
| enableRotate | `true` |
| enableZoom | `true` |
| enablePan | `true` |
| target moved during wait | `0.014694` |
| camera moved during wait | `0.014694` |
| controls target moved during wait | `0.014694` |
| drag angle change from clean canvas | `18.820256deg` |
| wheel distance delta | `-1.116883` |

Neptune did not fail mathematically, but the smaller target motion and large scene scale make the follow effect less legible.

## Overlay Reproduction

Desktop overlay test after selecting Earth and enabling Follow:

| Probe | Element under pointer |
| --- | --- |
| Clean tested point `(760, 360)` | `canvas` |
| FocusCard point `(120, 120)` | `img.focus-image` |
| Near planet-ish point `(520, 430)` | `canvas` |

Dragging over the FocusCard reproduced the perceived stuck behavior:

| Metric | Value |
| --- | --- |
| gesture start element | `img.focus-image` |
| camera moved | `0.044412` |
| controls moved | `0.044412` |
| angle change | `0deg` |

Interpretation: the camera/controls still moved only because Follow applied the target delta. The user's drag did not rotate the camera because the gesture started over the FocusCard, not the canvas. This feels like the camera is stuck or being pulled along.

Relevant overlay sizes in the observed desktop viewport:

| Overlay | Approx. area |
| --- | --- |
| FocusCard | `9.25%` |
| Timeline panel | `5.90%` |
| Simulation notice | `2.10%` |
| Side panel | `20.00%` |

## Mobile Reproduction

The Browser viewport override produced an effective mobile layout of `488x1055`, still below the mobile breakpoint.

Mobile observations:

- Menu opens to `compact`.
- Catalog selection requires an extra `More` step to expand the bottom sheet.
- The DOM contains more than one Follow button after selection: the visible compact card Follow and bottom-sheet Follow controls.
- When the visible compact card Follow was clicked, the UI changed to `Stop`.
- After the render loop was active, `CameraRig` reported `followEnabled = true`, `selectedId = earth`, and `mode = follow`.
- Clean mobile canvas interaction worked when the gesture started in a free canvas area.

Mobile metrics from free canvas:

| Metric | Value |
| --- | --- |
| selectedId | `earth` |
| followEnabled | `true` |
| controls.enabled | `true` |
| enableRotate | `true` |
| enableZoom | `true` |
| enablePan | `true` |
| drag angle change | `27.362269deg` |
| drag angle after next frame | `27.362617deg` |
| wheel distance delta | `-1.223482` |
| wheel next-frame drift | `0` |

Mobile overlay sizes in the observed viewport:

| Overlay | Approx. area |
| --- | --- |
| Mobile object card | `14.99%` |
| Mobile HUD | `5.27%` |
| Timeline panel inside mobile controls | `16.93%` |
| Bottom sheet when offscreen/hidden by transform | rect still reports `68.25%`, but `elementFromPoint` at free scene points returned `canvas` |

Important limitation: during part of the automated mobile run, `document.visibilityState` was `hidden`, which throttled frame updates and briefly made the debug dataset appear stale. This is not the same as the user's visible-device experience, but it explains one false negative while reproducing through the Browser plugin.

## Zoom -> Follow

Zoom before Follow leaves `zoomedIn = true` while Follow starts:

| Metric | Value |
| --- | --- |
| after zoom mode | `free` |
| after zoom `zoomedIn` | `true` |
| Follow start mode | `follow` |
| Follow start `zoomedIn` | `true` |
| Follow start distance | `2.014503` |
| drag angle change | `49.885965deg` |
| wheel length change | `-0.100725` |

This scenario did not hard-lock OrbitControls, but it leaves a confusing state: the UI still considers the view zoomed while Follow owns the moving target. That can make Zoom and Follow feel like shared internal logic even though the camera delta path is separated.

## Follow Before Simulation Controls

Follow remained active while toggling Simulation, `1000x`, and Reverse:

| Metric | Value |
| --- | --- |
| target | `mars` |
| start mode | `follow` |
| after speed mode | `follow` |
| after reverse mode | `follow` |
| drag angle change after controls | `45.191078deg` |

No mathematical break was found in this flow.

## Root Cause Probable

The bug is not one single disabled OrbitControls flag.

Probable combined cause:

1. Follow activation abruptly changes `controls.target` to the selected body without a camera/framing transition. The user perceives this as the camera being taken over.
2. During Follow, only gestures that start on the canvas can orbit/zoom. Gestures starting on FocusCard, timeline, mobile card, or sheet controls do not reach OrbitControls.
3. The previous validation used clean canvas coordinates, so it proved the delta algorithm but not the actual user gesture path.
4. `zoomedIn` remains true in the Zoom -> Follow flow, keeping the UI semantically confusing even if the camera no longer tracks by the old zoom path.
5. Mobile has duplicate Follow controls in DOM surfaces, so validation must target the visible compact card button specifically.

## Minimal Correction Proposed

Do not rewrite the orbital engine. The minimal follow UX correction should be in the camera/control layer:

1. On Follow activation, do a one-time smooth framing transition to a usable orbit distance around the target, then switch to delta-follow.
2. While that transition is running, show a clear `Following <object>` state and keep `Stop Follow` visible.
3. When Follow starts, clear `zoomedIn` or separate Zoom UI state from active Follow state so the user does not see both concepts active.
4. Make FocusCard and mobile compact card less likely to block camera gestures:
   - keep action buttons interactive;
   - consider `pointer-events: none` for non-interactive card regions, with `pointer-events: auto` only on buttons/scrollable content; or
   - collapse/minimize the card automatically when Follow starts.
5. Add a Playwright regression that intentionally drags over:
   - clean canvas, expected rotate;
   - FocusCard, expected no rotate but documented as blocked UI;
   - mobile compact card-free area, expected rotate;
   - mobile card area, expected blocked UI.

## Conclusion

The previous numeric PASS was too narrow. The delta-follow implementation works in a clean canvas area across Earth, Saturn, Neptune, mobile, and Simulation/Reverse, but the real user experience can still feel broken because Follow activation is abrupt and common drag start areas are overlays rather than canvas.

Treat the current state as a Follow UX failure until the activation/framing and overlay interaction model are improved.
