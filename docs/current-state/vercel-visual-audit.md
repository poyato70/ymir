# Ymir Visual Audit - Playwright

Generated at: 2026-06-02T14:04:44Z

## Scope

Automated visual audit using Chromium through Playwright.

Targets:

- Local: `http://localhost:5173/`
- Online: `https://ymir-two.vercel.app/`

Viewports:

- Desktop: `1440x900`
- Mobile: `390x844`

Artifacts:

- Screenshots: `docs/current-state/screenshots/`
- Raw machine summary: `docs/current-state/screenshots/visual-audit-summary.json`

## Summary

| Target | Viewport | Result | Canvas | WebGL | Approx FPS | Console errors | Network errors |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Local | Desktop 1440x900 | Passed | 1 canvas, `1080x900` client | WebGL yes, WebGL2 no | 3 fps | 0 | 1 aborted `/api/scene` request |
| Local | Mobile 390x844 | Partial | 1 canvas, `390x844` client, `780x1688` backing | WebGL yes, WebGL2 no | 4 fps | 0 | 1 aborted `/api/scene` request |
| Vercel | Desktop 1440x900 | Passed | 1 canvas, `1080x900` client | WebGL yes, WebGL2 no | 4 fps | 0 | 0 |
| Vercel | Mobile 390x844 | Partial | 1 canvas, `390x844` client, `780x1688` backing | WebGL yes, WebGL2 no | 5 fps | 0 | 0 |

Notes:

- FPS is approximate and low because it was measured in headless Chromium while screenshots and animation were being sampled. Treat it as comparative audit metadata, not a production FPS benchmark.
- Local `net::ERR_ABORTED` entries were observed on `/api/scene` during rapid simulation/time interactions. They appear consistent with in-flight fetch cancellation during state changes, not a failed final render.
- No JavaScript console errors were captured.
- Online Vercel smoke coverage was feasible and completed for desktop; mobile loaded and rendered, but some automated clicks were blocked by mobile layout layering.

## Findings

1. Desktop visual flow passes locally and online.
   The app renders the WebGL canvas, simulation controls, body selection, Saturn focus card, and More Info panel in both local and Vercel desktop runs.

2. Mobile renders correctly but has automation-accessibility friction.
   In mobile, the menu/sheet states can leave controls mounted but outside the clickable viewport, or covered by the expanded sheet. Playwright observed cases where:
   - `Simulation` existed but was outside the viewport in compact sheet state.
   - the expanded sheet intercepted clicks intended for the HUD `Pause` button.
   - catalog rows such as Earth/Saturn were present in the DOM while hidden in compact mode.

3. WebGL support is available in all tested runs.
   WebGL was reported as supported. WebGL2 was not reported in the audit environment.

4. Canvas sizing is stable.
   Desktop canvas used `1080x900` client dimensions because the 360px side panel consumes the rest of the `1440x900` viewport. Mobile canvas filled the `390x844` viewport with `2x` backing resolution.

## Desktop Screenshots - Local

- [Initial](screenshots/local-desktop-initial.png)
- [Simulation mode](screenshots/local-desktop-simulation-mode.png)
- [After Play](screenshots/local-desktop-after-play.png)
- [After Reverse](screenshots/local-desktop-after-reverse.png)
- [Earth selected](screenshots/local-desktop-earth-selected.png)
- [Saturn selected](screenshots/local-desktop-saturn-selected.png)
- [More Info open](screenshots/local-desktop-more-info-open.png)

## Mobile Screenshots - Local

- [Initial](screenshots/local-mobile-initial.png)
- [Simulation mode](screenshots/local-mobile-simulation-mode.png)
- [After Play](screenshots/local-mobile-after-play.png)
- [After Reverse](screenshots/local-mobile-after-reverse.png)
- [Earth selected attempt](screenshots/local-mobile-earth-selected.png)
- [Saturn selected attempt](screenshots/local-mobile-saturn-selected.png)
- [More Info attempt](screenshots/local-mobile-more-info-open.png)
- [Mobile menu open](screenshots/local-mobile-mobile-menu-open.png)

## Desktop Screenshots - Vercel

- [Initial](screenshots/vercel-desktop-initial.png)
- [Simulation mode](screenshots/vercel-desktop-simulation-mode.png)
- [After Play](screenshots/vercel-desktop-after-play.png)
- [After Reverse](screenshots/vercel-desktop-after-reverse.png)
- [Earth selected](screenshots/vercel-desktop-earth-selected.png)
- [Saturn selected](screenshots/vercel-desktop-saturn-selected.png)
- [More Info open](screenshots/vercel-desktop-more-info-open.png)

## Mobile Screenshots - Vercel

- [Initial](screenshots/vercel-mobile-initial.png)
- [Simulation mode](screenshots/vercel-mobile-simulation-mode.png)
- [After Play](screenshots/vercel-mobile-after-play.png)
- [After Reverse](screenshots/vercel-mobile-after-reverse.png)
- [Earth selected attempt](screenshots/vercel-mobile-earth-selected.png)
- [Saturn selected attempt](screenshots/vercel-mobile-saturn-selected.png)
- [More Info attempt](screenshots/vercel-mobile-more-info-open.png)
- [Mobile menu open](screenshots/vercel-mobile-mobile-menu-open.png)

## Detailed Action Results

### Local Desktop

All requested desktop actions completed:

- Simulation mode
- Play
- Reverse
- Earth selection
- Saturn selection
- More Info

### Vercel Desktop

All requested desktop actions completed:

- Simulation mode
- Play
- Reverse
- Earth selection
- Saturn selection
- More Info

### Local Mobile

Screenshots were captured, but full action verification is partial.

Observed automation blockers:

- `Menu` click timed out once while the element was visible and stable.
- In an earlier pass, compact sheet state hid catalog rows while keeping them mounted.
- Earth/Saturn rows were not reliably clickable until sheet expansion/scroll behavior is more deterministic.

### Vercel Mobile

Screenshots were captured, but full action verification is partial.

Observed automation blockers:

- The expanded mobile sheet intercepted clicks intended for the HUD `Pause` button.
- Compact sheet state can keep controls/catalog rows mounted but outside the clickable viewport.

## Recommendations

1. Add stable test IDs for primary scene controls.
   Suggested targets: `timeline-realtime`, `timeline-simulation`, `timeline-play`, `timeline-reverse`, `mobile-menu`, `catalog-earth`, `catalog-saturn`, `focus-more-info`.

2. Improve mobile sheet click semantics.
   Ensure compact/expanded states do not leave hidden catalog rows as the first matching button targets, and consider keeping HUD buttons outside sheet hit-test overlap.

3. Add a dedicated visual audit script later.
   This audit used an inline Playwright runner to avoid changing app code. A future tracked script could make this repeatable in CI.

4. Consider a production FPS audit with headed Chrome or browser tracing.
   The headless approximation is useful for smoke checks but not a reliable performance benchmark.
