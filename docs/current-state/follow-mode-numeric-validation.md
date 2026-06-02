# Ymir Follow Mode Numeric Validation

Date: 2026-06-02

Scope: ETAPA 11.4d - numerical validation of Follow Mode using live camera/control metrics.

## Result

PASS.

Follow now tracks the selected target by applying the target movement delta to both `camera.position` and `controls.target`. It does not continuously reset the camera to a fixed offset. Drag and wheel interactions during Follow are preserved on subsequent frames. Zoom behaves as a one-shot camera transition and does not enable continuous live tracking.

Pixel-diff was not used as proof. Screenshots were captured only as complementary evidence.

## Instrumentation

Validation used the development-only camera debug object:

```ts
window.__YMIR_CAMERA_DEBUG__
```

Captured fields:

- `mode`
- `selectedId`
- `followEnabled`
- `cameraPosition`
- `controlsTarget`
- `targetWorldPosition`
- `cameraTargetDistance`
- `offsetLength`

Derived values:

- `offset = camera.position - targetWorldPosition`
- `targetDelta = targetWorldPosition(t1) - targetWorldPosition(t0)`
- `cameraDelta = camera.position(t1) - camera.position(t0)`
- `controlsDelta = controls.target(t1) - controls.target(t0)`
- `cameraMinusTargetDeltaError`
- `controlsMinusTargetDeltaError`
- offset direction angle changes after drag
- offset length changes after wheel

Raw evidence:

- `docs/current-state/screenshots/follow-numeric-validation/follow-mode-numeric-validation-raw.json`

## Environment

| Item | Value |
| --- | --- |
| URL | `http://localhost:5173/` |
| Viewport | `1440x900` |
| Browser | Playwright Chromium |
| Target | Earth |
| Mode | Simulation |
| Speed | `1000x` |

## Follow Start

After selecting Earth and activating Follow:

| Metric | Value |
| --- | --- |
| mode | `follow` |
| selectedId | `earth` |
| followEnabled | `true` |
| camera.position | `[-0.014785, 12.8, 23.596009]` |
| controls.target | `[2.957267, 0, 0.504554]` |
| targetWorldPosition | `[2.957267, 0, 0.504554]` |
| offset | `[-2.972052, 12.8, 23.091455]` |
| offsetLength | `26.568560` |
| controlsTargetError | `0` |

## Follow After 3 Seconds At 1000x

| Metric | Value |
| --- | --- |
| mode | `follow` |
| selectedId | `earth` |
| followEnabled | `true` |
| camera.position | `[-0.109073, 12.8, 23.987753]` |
| controls.target | `[2.862979, 0, 0.896298]` |
| targetWorldPosition | `[2.862979, 0, 0.896298]` |
| offset | `[-2.972052, 12.8, 23.091455]` |
| offsetLength | `26.568560` |
| controlsTargetError | `0` |

## Follow Motion Delta

| Metric | Value |
| --- | --- |
| targetDelta | `[-0.094287, 0, 0.391744]` |
| cameraDelta | `[-0.094287, 0, 0.391744]` |
| controlsDelta | `[-0.094287, 0, 0.391744]` |
| targetDeltaLength | `0.402931` |
| cameraDeltaLength | `0.402931` |
| controlsDeltaLength | `0.402931` |
| cameraMinusTargetDeltaError | `0` |
| controlsMinusTargetDeltaError | `0` |
| offsetLengthBefore | `26.568560` |
| offsetLengthAfter | `26.568560` |
| offsetLengthDrift | `0` |

Interpretation: Earth moved, and both camera and controls target moved by the same delta. The offset length stayed stable, proving Follow is preserving the current framing rather than replacing it with a fixed camera offset.

## Drag During Follow

| Metric | Value |
| --- | --- |
| offsetLengthBefore | `26.568560` |
| offsetLengthAfterDrag | `26.568560` |
| offsetLengthAfterNextFrame | `26.568560` |
| offsetLengthDriftNextFrame | `0` |
| angleChangeDeg | `63.469503` |
| angleStillChangedAfterNextDeg | `63.275535` |
| angleDriftNextFrameDeg | `1.740066` |

Interpretation: manual orbit changed the camera direction by about `63.47deg`. On the next frame, the direction was still changed by about `63.28deg`, so Follow did not restore the previous/default offset. The small next-frame angle drift is OrbitControls damping, not a snap-back.

## Wheel Zoom During Follow

| Metric | Value |
| --- | --- |
| offsetLengthBefore | `26.568560` |
| offsetLengthAfterWheel | `27.966905` |
| offsetLengthAfterNextFrame | `27.966905` |
| wheelOffsetLengthDelta | `1.398345` |
| offsetLengthDriftNextFrame | `0` |
| directionAngleDriftNextFrameDeg | `0.040353` |

Interpretation: wheel zoom changed the camera-target distance and the next frame preserved the new distance. Follow did not pull the camera back to a default distance.

## Stop Follow

| Metric | Value |
| --- | --- |
| followEnabled | `false` |
| mode | `free` |
| selectedId | `earth` |
| visible selected actions | `FollowZoomMore info` |
| cameraMoveFromWheelStop | `0.400912` |
| controlsMoveFromWheelStop | `0.408242` |

Interpretation: Stop Follow disabled follow tracking while keeping the Earth selection active. The camera remained in free mode instead of being reset.

## Zoom One-Shot

| Metric | Value |
| --- | --- |
| settledMode | `free` |
| laterMode | `free` |
| followEnabledSettled | `false` |
| followEnabledLater | `false` |
| targetMovedAfterZoom | `0.257957` |
| cameraMovedAfterZoom | `0.000000006` |
| controlsMovedAfterZoom | `0` |
| offsetLengthSettled | `1.753760` |
| offsetLengthLater | `1.949834` |

Interpretation: after Zoom settled, Earth continued moving but `camera.position` and `controls.target` did not track it. This confirms Zoom is a one-shot movement and `zoomedIn` does not activate live tracking.

## Criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| Target moves during Follow | PASS | `targetDeltaLength = 0.402931` |
| `controls.target` tracks target position | PASS | `controlsTargetError = 0` |
| Camera moves by same delta as target | PASS | `cameraMinusTargetDeltaError = 0` |
| Offset length remains stable during Follow | PASS | `offsetLengthDrift = 0` |
| Drag changes camera direction | PASS | `angleChangeDeg = 63.469503` |
| Drag is not undone next frame | PASS | `angleStillChangedAfterNextDeg = 63.275535` |
| Wheel changes camera distance | PASS | `wheelOffsetLengthDelta = 1.398345` |
| Wheel distance is preserved next frame | PASS | `offsetLengthDriftNextFrame = 0` |
| Stop Follow disables tracking | PASS | `followEnabled = false`, `mode = free` |
| Stop Follow keeps selection | PASS | `selectedId = earth` |
| Zoom does not live-track | PASS | target moved `0.257957`, camera moved `0.000000006`, controls moved `0` |
| Follow is not just a button state | PASS | target, camera, and controls deltas match numerically |

## Complementary Screenshots

Screenshots are supplementary and were not used as the primary validation signal:

- `docs/current-state/screenshots/follow-numeric-validation/01-earth-follow-t0.png`
- `docs/current-state/screenshots/follow-numeric-validation/02-earth-follow-after-3s-1000x.png`
- `docs/current-state/screenshots/follow-numeric-validation/03-earth-follow-after-drag.png`
- `docs/current-state/screenshots/follow-numeric-validation/04-earth-follow-after-wheel.png`
- `docs/current-state/screenshots/follow-numeric-validation/05-earth-after-stop-follow.png`
- `docs/current-state/screenshots/follow-numeric-validation/06-earth-zoom-settled.png`

## Conclusion

The numerical validation confirms the intended Follow Mode semantics:

- Follow continuously tracks Earth by target delta.
- Follow preserves user-controlled orbit angle and zoom distance.
- Stop Follow exits tracking without clearing selection.
- Zoom is separated from Follow and performs only a one-time camera movement.
