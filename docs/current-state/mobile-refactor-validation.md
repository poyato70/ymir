# Ymir Mobile Refactor Validation

Date: 2026-06-02

Scope: ETAPA 11.5 - final validation pass for Etapa 11 mobile refactor.

## Status Geral

Status: approved with observations.

The mobile refactor is usable across the requested viewports. The 3D scene remains dominant, the minimal HUD is visible and touch-friendly, the desktop sidebar is hidden on mobile, the bottom sheet works in compact/expanded/hidden states, and desktop behavior did not regress.

No feature changes were implemented in this validation pass. No blocking bug was found.

## Viewports Validated

| Viewport   | Canvas              | Mobile HUD | Desktop sidebar | Result |
| ---------- | ------------------- | ---------- | --------------- | ------ |
| `390x844`  | `390x844`, 1 canvas | visible    | hidden          | PASS   |
| `414x896`  | `414x896`, 1 canvas | visible    | hidden          | PASS   |
| `430x932`  | `430x932`, 1 canvas | visible    | hidden          | PASS   |
| `1440x900` | 1 canvas            | hidden     | visible         | PASS   |

Raw results:

- `docs/current-state/screenshots/mobile-refactor/validation-results.json`
- `docs/current-state/screenshots/mobile-refactor/direct-astro-tap-result.json`

## Mobile Flow Results

| Flow                      | Result | Evidence                                                                                |
| ------------------------- | ------ | --------------------------------------------------------------------------------------- |
| Open application          | PASS   | Canvas visible, HUD text `Pause100x7/7MenuHide` at `390x844`; no desktop sidebar        |
| Scene orbit/pan           | PASS   | Camera moved `21.957` units during drag at `390x844`                                    |
| Scene zoom                | PASS   | Camera-target distance changed by `-1.337993` after wheel gesture                       |
| Direct astro tap          | PASS   | Direct Saturn tap at `390x844` selected `saturn` and opened compact card                |
| Selection persistence     | PASS   | Earth and Saturn compact cards remained available through More Info open/close          |
| Menu compact sheet        | PASS   | Menu opened compact sheet; sheet pointer events active only while open                  |
| Expanded bottom sheet     | PASS   | Expanded sheet showed Time, Scene, Filters, Catalog controls                            |
| Hidden sheet interception | PASS   | Hidden sheet and backdrop had `pointer-events: none`; scene-middle resolved to `canvas` |
| Timeline buttons          | PASS   | Pause, Reverse, and `1,000x` were clicked successfully                                  |
| Timeline slider           | PASS   | Slider value changed to `30` after drag                                                 |
| Earth More Info           | PASS   | Mobile More Info sheet opened and closed                                                |
| Saturn More Info          | PASS   | Mobile More Info sheet opened and closed                                                |
| Filters/catalog           | PASS   | NEO filter showed 6 available NEO rows                                                  |

## Desktop Regression

| Check                                   | Result |
| --------------------------------------- | ------ |
| Desktop sidebar visible                 | PASS   |
| Mobile HUD hidden on desktop            | PASS   |
| FocusCard visible after Earth selection | PASS   |
| More Info expands on desktop            | PASS   |
| Desktop timeline visible and usable     | PASS   |

Desktop screenshots:

- `docs/current-state/screenshots/mobile-refactor/desktop-1440x900-01-initial.png`
- `docs/current-state/screenshots/mobile-refactor/desktop-1440x900-02-earth-selected.png`
- `docs/current-state/screenshots/mobile-refactor/desktop-1440x900-03-more-info.png`

## Screenshots

Mobile `390x844`:

- `docs/current-state/screenshots/mobile-refactor/mobile-390x844-01-initial.png`
- `docs/current-state/screenshots/mobile-refactor/mobile-390x844-02-sheet-compact.png`
- `docs/current-state/screenshots/mobile-refactor/mobile-390x844-03-sheet-expanded.png`
- `docs/current-state/screenshots/mobile-refactor/mobile-390x844-04-earth-selected.png`
- `docs/current-state/screenshots/mobile-refactor/mobile-390x844-05-earth-more-info.png`
- `docs/current-state/screenshots/mobile-refactor/mobile-390x844-06-saturn-selected.png`
- `docs/current-state/screenshots/mobile-refactor/mobile-390x844-07-saturn-more-info.png`
- `docs/current-state/screenshots/mobile-refactor/mobile-390x844-08-final.png`
- `docs/current-state/screenshots/mobile-refactor/mobile-390x844-direct-saturn-tap.png`

Mobile `414x896` and `430x932` screenshots are saved in the same folder with matching viewport prefixes.

## Bugs Encontrados

No blocking mobile bug was found.

Non-blocking observations:

- The temporary simulation notice occupies the top of the initial mobile viewport. It is readable and dismissible, but it reduces immersion during the first few seconds.
- The HUD showed `0/0` briefly in some runs before scene data finished loading. It updated after the scene response completed.
- Playwright recorded one `net::ERR_ABORTED` request per viewport for `/api/scene`. This happened during reload/navigation lifecycle and did not surface as a UI error; console errors were `0`.

## Bugs Corrigidos Nesta Etapa

None. This pass did not require code fixes.

## Polish 11.5a

Status: implemented.

- Mobile simulation notice is shorter, lower height, dismissible, and auto-hides faster on mobile.
- Mobile HUD now shows `--/--` while scene data is loading, instead of briefly showing `0/0`.
- The mobile Playwright validation flow is versioned at `scripts/mobile-refactor-validation.cjs`.

## Versioned Validation Script

Script:

- `scripts/mobile-refactor-validation.cjs`

Output:

- screenshots: `docs/current-state/screenshots/mobile-refactor/`
- results JSON: `docs/current-state/screenshots/mobile-refactor/validation-results.json`

How to run:

1. Start the app locally:

```powershell
pnpm --filter @ymir/web dev
```

2. In another terminal, run the mobile validation:

```powershell
pnpm validate:mobile
```

For a quick browser smoke check before running the full suite:

```powershell
pnpm validate:mobile:smoke
```

The script uses the project dev dependency `playwright`. Prepare a fresh machine with:

```powershell
pnpm install
pnpm validate:browser:install
pnpm validate:browser:check
```

Optional target URL:

```powershell
$env:YMIR_BASE_URL="https://ymir-two.vercel.app/"
pnpm validate:mobile
```

Latest 11.5a run:

- Date: 2026-06-03
- Target: `http://localhost:5173/`
- Local API: `http://127.0.0.1:3333/api/scene` returned `200`
- Console errors: `0` across mobile and desktop runs
- Canvas count: `1` in all validated viewports
- Mobile canvas dimensions: `390x844`, `414x896`, `430x932`
- Desktop canvas dimensions: `1080x900` inside the desktop shell
- Mobile hidden sheet pointer events: `none`
- NEO catalog rows observed: `4`
- Network notes: each viewport recorded one aborted `/api/scene` request during navigation lifecycle; final scene data loaded successfully.

## Bugs Pendentes

- Follow Mode UX remains tracked separately in `docs/current-state/follow-mode-real-user-repro.md`. It is not considered resolved by this mobile validation pass.

## Recomendações Futuras

- Add deterministic scene hit-test helpers for direct planet tapping, so future tests do not depend on visual coordinates.
- Keep the mobile card compact while Follow is active, or auto-minimize it, to maximize available camera gesture area.

## Validation Commands

The visual validation used Playwright Chromium against `http://localhost:5173/`.

Final local checks should include:

- `pnpm --filter @ymir/web typecheck`
- `pnpm --filter @ymir/web lint`
- `pnpm test`
- `pnpm build`
- `pnpm vercel:check`
- `pnpm vercel:bundle-api`
