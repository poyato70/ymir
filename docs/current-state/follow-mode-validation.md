# Ymir Follow Mode Validation

Date: 2026-06-02  
Validated build stamp: `Ymir v0.2.1 · 2026-06-02`  
Branch: `codex/ymir-vercel-ready`

## Summary

Follow mode is substantially improved after the click-target and orbital-runtime fixes.

Desktop selection no longer falls through to Oort Cloud or large region meshes during direct scene clicks. Follow exposes a working `Stop follow` toggle, keeps selection active, survives simulation speed changes, and remains active through reverse playback. Mobile Follow is touchable from the compact object card and can be stopped.

One caveat remains: `Zoom` and `Follow` are distinct UI states, but `CameraRig` still treats `zoomedIn` as a live tracking condition. This means Zoom does not turn on the Follow button state, but internally it continues using the selected body's live position while zoomed. If the intended behavior is strictly "one-time camera move, then free OrbitControls", `Zoom` still needs a follow-decoupling pass.

## Evidence

Raw Playwright evidence:

- `docs/current-state/screenshots/follow-validation/follow-validation-raw.json`

Screenshots:

- `docs/current-state/screenshots/follow-validation/desktop-neptune-selected.png`
- `docs/current-state/screenshots/follow-validation/desktop-after-zoom.png`
- `docs/current-state/screenshots/follow-validation/desktop-after-zoom-drag.png`
- `docs/current-state/screenshots/follow-validation/desktop-follow-a.png`
- `docs/current-state/screenshots/follow-validation/desktop-follow-b.png`
- `docs/current-state/screenshots/follow-validation/desktop-follow-after-wheel.png`
- `docs/current-state/screenshots/follow-validation/desktop-follow-after-drag.png`
- `docs/current-state/screenshots/follow-validation/desktop-follow-1000x.png`
- `docs/current-state/screenshots/follow-validation/desktop-follow-reverse.png`
- `docs/current-state/screenshots/follow-validation/mobile-earth-selected.png`
- `docs/current-state/screenshots/follow-validation/mobile-after-follow.png`
- `docs/current-state/screenshots/follow-validation/mobile-bottom-sheet-with-selection.png`

Pixel-diff checks:

| Check | Result |
| --- | ---: |
| Zoom view before/after drag | 8.064% changed |
| Follow view over time | 4.969% changed |
| Follow view after wheel | 2.594% changed |
| Follow view after drag | 4.343% changed |

## 1. Zoom

Status: Partial pass.

Validated:

- Selecting Neptune from the scene opens the focus card for `Neptune`.
- Clicking `Zoom` changes the action row to `FollowReset zoomMore info`.
- The Follow action remains `Follow`; it is not toggled to `Stop follow`.
- Dragging after Zoom changes the rendered view, so OrbitControls is not completely locked.

Concern:

- `apps/web/src/ui/SceneViewport.tsx` uses `const shouldTrackLivePosition = (zoomedIn || followSelection) && liveFocusPosition !== null;`.
- Because `zoomedIn` is included, Zoom still tracks the live body position internally.
- This does not activate the Follow UI state, but it is not a purely one-shot zoom behavior.

Recommendation:

- If strict one-shot Zoom is required, decouple `zoomedIn` from live tracking after the initial camera transition. Keep live tracking only for `followSelection`.

## 2. Follow

Status: Pass with observation.

Validated:

- Clicking `Follow` changes the focus card actions to `Stop followZoomMore info`.
- Follow remains active over time while Neptune moves.
- Follow survives wheel and drag interactions; the rendered view changes and the selection remains `Neptune`.
- `Stop follow` toggles back to `FollowZoomMore info`.

Observation:

- The view changes under drag/wheel, which indicates OrbitControls is still responding.
- Because the camera rig also lerps toward `liveFocusPosition + CAMERA_FOLLOW_OFFSET` every frame, user-authored orbit/zoom may be partially damped back toward the follow offset. This is acceptable for guided follow, but not for fully free orbit-around-target behavior.

## 3. Selection

Status: Pass.

Validated:

- Selection remains active after clicking empty sky.
- `onPointerMissed` intentionally keeps active focus.
- Direct scene click validation after the latest fix selected `Sun`, `Uranus`, and `Neptune` without selecting Oort Cloud or Asteroid Belt.
- Regions remain selectable through the catalog/menu, not through oversized scene hit areas.

Limitation:

- Automated coordinate clicking cannot reliably hit every tiny visible planet after camera animations because the scene is moving and small bodies occupy few pixels. The important regression, accidental region/Oort selection, did not reproduce.

## 4. Simulation

Status: Pass.

Validated with Neptune followed:

- `1,000x` speed keeps selection as `Neptune`.
- Action row remains `Stop followZoomMore info`.
- `Reverse` keeps selection as `Neptune`.
- Timeline moved backward after Reverse, from approximately `9:13 PM` to `9:08 PM`.
- No console or page errors were captured.

## 5. Mobile

Status: Pass.

Validated at `390x844`:

- Selected Earth from the mobile catalog.
- Compact object card showed `More Info`, `Follow`, `Close`.
- Tapping `Follow` changed the compact card action to `Stop`.
- `Stop` was unique and touchable (`stopFollowButtonCount: 1`).
- Tapping `Stop` restored the card action to `Follow`.
- Opening the bottom sheet while a selection is active did not remove the compact object card.

Observation:

- Hidden bottom-sheet content still appears in DOM text extraction, but CSS keeps the hidden sheet outside the viewport and non-interactive (`pointer-events: none` from previous validation). No mobile click interception was observed in this run.

## Files Involved

- `apps/web/src/ui/SceneViewport.tsx`
- `apps/web/src/ui/SolarSystemReference.tsx`
- `apps/web/src/ui/App.tsx`
- `apps/web/src/ui/FocusCard.tsx`
- `apps/web/src/styles.css`

## Validation Commands

Passed:

```bash
pnpm --filter @ymir/web typecheck
pnpm --filter @ymir/web lint
```

Browser validation:

- Playwright desktop viewport: `1440x900`
- Playwright mobile viewport: `390x844`

## Acceptance Result

| Criterion | Result |
| --- | --- |
| No Zoom regression | Partial pass: UI state is distinct, but `zoomedIn` still live-tracks internally |
| OrbitControls not stuck | Pass |
| Selection not lost | Pass |
| Follow survives motion/speed/reverse | Pass |
| Mobile Follow/Stop touchable | Pass |
| Typecheck passes | Pass |
| Lint passes | Pass |

