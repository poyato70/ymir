# Ymir Follow Mode Real Fix

Date: 2026-06-02  
Build stamp: `Ymir v0.2.2 · 2026-06-02`

## Summary

Follow Mode was reimplemented so it follows the selected target by applying the target movement delta to both `camera.position` and `OrbitControls.target`. This replaces the previous behavior that continuously pulled the camera back to `liveFocusPosition + CAMERA_FOLLOW_OFFSET`.

Zoom was separated from Follow. Zoom now performs a one-shot camera transition and then returns the camera rig to free mode. Selection remains only a selection action and does not move the camera.

## Root Cause

The previous `CameraRig` used this combined condition:

```ts
const shouldTrackLivePosition = (zoomedIn || followSelection) && liveFocusPosition !== null;
```

When active, it recomputed camera placement every frame:

```ts
camera = liveFocusPosition + CAMERA_FOLLOW_OFFSET
```

That caused two problems:

- `Zoom` and `Follow` shared live-tracking behavior internally.
- During Follow, user orbit/zoom gestures were overwritten by the next frame because the camera was pulled back to a fixed offset.

The earlier pixel-diff validation showed visual changes, but did not prove that user-selected camera distance and angle were preserved. The new validation uses `window.__YMIR_CAMERA_DEBUG__` in development to inspect camera mode, position, controls target, target world position, and offset length.

## Files Altered

- `apps/web/src/ui/SceneViewport.tsx`
- `apps/web/src/ui/App.tsx`

## New Behavior

### Selection

Selection now only defines the selected object/body.

- It does not trigger a camera transition.
- It does not activate Follow.
- It does not activate Zoom.
- Empty-space clicks keep the current selection.

### Zoom

Zoom now uses `zoomRequestId` as a one-shot command.

- `Zoom` moves the camera once toward the selected object.
- `Reset zoom` moves the camera once back to the home view.
- `zoomedIn` no longer participates in continuous live tracking.
- After the transition settles, debug mode reports `mode: "free"` and `followEnabled: false`.

### Follow

Follow now tracks by delta:

1. On Follow activation, the rig stores the current target world position.
2. Each frame gets the selected target's current world position.
3. It computes:

```ts
delta = currentTargetWorldPosition - previousTargetWorldPosition
```

4. It applies the same delta to both:

```ts
camera.position += delta
controls.target += delta
```

5. It saves the current target as the previous target for the next frame.

This preserves the user's current camera angle and distance. Dragging changes the offset direction; wheel changes offset distance; the next follow frame carries those choices forward instead of resetting them.

## Development Instrumentation

In development only, `CameraRig` writes:

```ts
window.__YMIR_CAMERA_DEBUG__ = {
  mode,
  selectedId,
  followEnabled,
  cameraPosition,
  controlsTarget,
  targetWorldPosition,
  cameraTargetDistance,
  offsetLength
}
```

This is intentionally guarded by `import.meta.env.DEV`.

## Validation Evidence

Raw evidence:

- `docs/current-state/screenshots/follow-real-fix/follow-mode-real-fix-raw.json`
- `docs/current-state/screenshots/follow-real-fix/follow-mode-real-fix-targeted.json`

Screenshots:

- `docs/current-state/screenshots/follow-real-fix/desktop-selected-neptune.png`
- `docs/current-state/screenshots/follow-real-fix/desktop-after-one-shot-zoom.png`
- `docs/current-state/screenshots/follow-real-fix/desktop-zoom-settled-v2.png`
- `docs/current-state/screenshots/follow-real-fix/desktop-follow-later.png`
- `docs/current-state/screenshots/follow-real-fix/desktop-follow-after-drag.png`
- `docs/current-state/screenshots/follow-real-fix/mobile-follow-earth.png`

## Validation Results

### Zoom

Result: Pass.

- After clicking `Zoom`, `followEnabled` remained `false`.
- After the transition settled, debug reported `mode: "free"`.
- Waiting after the transition produced only small target drift from the still-moving selected body, not active camera tracking.
- Drag after Zoom changed the camera angle, confirming OrbitControls remained usable.

Targeted evidence:

- `modeLater: "free"`
- `followLater: false`
- Zoom drag angle change: `2.396°`

### Follow

Result: Pass.

- Follow reported `mode: "follow"` and `followEnabled: true`.
- The target moved and the camera moved by the corresponding delta.
- The camera was not reset to `target + CAMERA_FOLLOW_OFFSET`.

Targeted evidence:

- Wheel out changed follow distance by `+0.9736`.
- Wheel out drift after waiting: `0`.
- Wheel in changed follow distance by `-0.9736`.
- Wheel in drift after waiting: `0`.
- Drag changed camera angle by `47.684°`.
- Drag angle drift after waiting: `0.000002°`.

The near-zero drift confirms the next follow frames preserved the user-chosen angle instead of pulling the camera back to a fixed offset.

### Stop Follow

Result: Pass.

- `Stop follow` returned debug to `mode: "free"`.
- Selection remained active.
- Empty-space click did not remove selection.
- Camera stayed where it was.

### Simulation Speed And Reverse

Result: Pass.

- Follow stayed active at `1,000x`.
- Follow stayed active after `Reverse`.
- Selection remained `Neptune`.
- Action row remained `Stop followZoomMore info`.

### Mobile

Result: Pass.

- Selected Earth from the mobile catalog.
- Tapping `Follow` enabled debug follow mode for `earth`.
- The compact object card changed from `Follow` to `Stop`.
- `Stop` was unique and touchable.
- Tapping `Stop` restored free mode and kept Earth selected.

## Manual Validation Checklist

1. Select a planet directly in the scene.
2. Confirm selection card appears but camera does not move just because of selection.
3. Click `Zoom`.
4. Wait for the one-shot transition.
5. Drag the scene; camera should orbit freely and not snap back.
6. Click `Reset zoom`; camera should return once and then remain free.
7. Click `Follow`.
8. Drag around the followed body; the angle should remain after releasing.
9. Use wheel zoom; the distance should remain after releasing.
10. Set speed to `1,000x`; followed object should remain tracked.
11. Click `Reverse`; followed object should remain tracked.
12. Click `Stop follow`; selection remains and camera is free.
13. Click empty space; selection remains.
14. On mobile, select Earth, tap `Follow`, then tap `Stop`.

## Validation Commands

Passed:

```bash
pnpm --filter @ymir/web typecheck
pnpm --filter @ymir/web lint
```

