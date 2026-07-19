#!/usr/bin/env node

const fs = require("node:fs/promises");
const path = require("node:path");

let chromium;

try {
  ({ chromium } = require("playwright"));
} catch (error) {
  console.error(
    "Playwright is required to run this validation script. Make the playwright package available in the runner environment, then run this script again."
  );
  process.exit(1);
}

const repoRoot = path.resolve(__dirname, "..");
const isSmokeRun = process.argv.includes("--smoke");
const validationMode = isSmokeRun ? "mobile-smoke" : "mobile-full";
const screenshotDir = path.join(
  repoRoot,
  "docs",
  "current-state",
  "screenshots",
  isSmokeRun ? "mobile-smoke" : "mobile-refactor"
);
const baseUrl = process.env.YMIR_BASE_URL ?? "http://localhost:5173/";
const mobileViewports = [
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 430, height: 932 }
];
const desktopViewport = { width: 1440, height: 900 };

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const now = () => Date.now();

const screenshotName = (prefix, index, label) =>
  `${prefix}-${String(index).padStart(2, "0")}-${label}.png`;

function isSceneApiUrl(url) {
  try {
    return new URL(url).pathname === "/api/scene";
  } catch {
    return false;
  }
}

async function timeStage(timings, stageName, action) {
  const startedAt = now();

  try {
    return await action();
  } finally {
    timings[stageName] = (timings[stageName] ?? 0) + (now() - startedAt);
  }
}

async function capture(page, prefix, index, label, timings) {
  const fileName = screenshotName(prefix, index, label);
  await timeStage(timings, "screenshots", () =>
    page.screenshot({ fullPage: true, path: path.join(screenshotDir, fileName) })
  );
  return fileName;
}

function createNetworkEntry(request) {
  return {
    errorText: request.failure()?.errorText ?? "failed",
    method: request.method(),
    url: request.url()
  };
}

function createPageTelemetry(page) {
  const consoleErrors = [];
  const networkWarnings = [];
  const blockingNetworkFailures = [];
  const abortedRequests = [];
  const sceneResponses = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });

  page.on("requestfailed", (request) => {
    const entry = createNetworkEntry(request);
    const isSceneAbort = isSceneApiUrl(entry.url) && entry.errorText.includes("ABORTED");

    if (isSceneAbort) {
      abortedRequests.push(entry);
      networkWarnings.push({ ...entry, reason: "scene-request-aborted-during-transition" });
      return;
    }

    blockingNetworkFailures.push(entry);
  });

  page.on("response", (response) => {
    const url = response.url();

    if (!isSceneApiUrl(url)) {
      return;
    }

    const entry = {
      ok: response.ok(),
      status: response.status(),
      url
    };

    sceneResponses.push(entry);

    if (response.status() >= 400) {
      blockingNetworkFailures.push({
        errorText: `HTTP ${response.status()}`,
        method: "GET",
        url
      });
    }
  });

  return {
    abortedRequests,
    blockingNetworkFailures,
    consoleErrors,
    networkWarnings,
    sceneResponses
  };
}

async function waitForScene(page, timings) {
  const firstSceneResponsePromise = page
    .waitForResponse((response) => isSceneApiUrl(response.url()) && response.ok(), {
      timeout: 30000
    })
    .catch(() => null);

  await timeStage(timings, "pageLoad", () => page.goto(baseUrl, { waitUntil: "domcontentloaded" }));
  const firstSceneResponse = await timeStage(
    timings,
    "firstSceneResponse",
    () => firstSceneResponsePromise
  );
  await page.locator("canvas").first().waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.querySelectorAll("canvas").length === 1, undefined, {
    timeout: 10000
  });

  return {
    firstSceneStatus: firstSceneResponse?.status() ?? null,
    firstSceneUrl: firstSceneResponse?.url() ?? null
  };
}

async function collectPageState(page) {
  return page.evaluate(() => {
    const canvasElements = Array.from(document.querySelectorAll("canvas"));
    const canvas = canvasElements[0] ?? null;
    const mobileHud = document.querySelector(".mobile-hud");
    const sidePanel = document.querySelector(".side-panel");
    const bottomSheet = document.querySelector(".mobile-controls-sheet");
    const backdrop = document.querySelector(".mobile-sheet-backdrop");
    const canvasRect = canvas?.getBoundingClientRect();

    return {
      bottomSheetClassName: bottomSheet?.className ?? null,
      bottomSheetPointerEvents:
        bottomSheet === null ? null : getComputedStyle(bottomSheet).pointerEvents,
      canvasCount: canvasElements.length,
      canvasHeight: canvasRect?.height ?? 0,
      canvasWidth: canvasRect?.width ?? 0,
      hiddenBackdropPointerEvents:
        backdrop === null ? null : getComputedStyle(backdrop).pointerEvents,
      hudText: mobileHud?.textContent?.replace(/\s+/g, " ").trim() ?? null,
      mobileHudDisplay: mobileHud === null ? null : getComputedStyle(mobileHud).display,
      sceneElementAtCenter:
        document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)?.tagName ?? null,
      sidePanelDisplay: sidePanel === null ? null : getComputedStyle(sidePanel).display,
      viewportHeight: window.innerHeight,
      viewportWidth: window.innerWidth
    };
  });
}

async function clickFirstVisible(locator, description) {
  const count = await locator.count();

  for (let index = 0; index < count; index += 1) {
    const candidate = locator.nth(index);

    if (await candidate.isVisible()) {
      await candidate.click();
      return;
    }
  }

  throw new Error(`Unable to click visible element: ${description}`);
}

async function selectCatalogBody(page, bodyName) {
  const bodyRows = page.locator("button.object-row").filter({ hasText: bodyName });
  await clickFirstVisible(bodyRows, `catalog body ${bodyName}`);
}

async function openDesktopMenu(page) {
  const sidePanel = page.locator(".side-panel");

  if ((await sidePanel.count()) === 0 || !(await sidePanel.first().isVisible())) {
    await clickFirstVisible(page.getByRole("button", { name: "Menu" }), "desktop Menu");
    await sidePanel.first().waitFor({ state: "visible", timeout: 5000 });
  }
}

async function selectMobileViewMode(page, modeName, timings) {
  await openMobileSheet(page, true, timings);
  await page.locator(".mobile-controls-sheet").evaluate((element) => {
    const content = element.querySelector(".mobile-sheet-content");

    if (content !== null) {
      content.scrollTo({ top: 0 });
    }
  });
  await clickFirstVisible(
    page.locator(".mobile-controls-sheet button").filter({ hasText: modeName }),
    modeName
  );
  await page
    .locator(".mobile-controls-sheet button.filter-chip.active")
    .filter({ hasText: modeName })
    .first()
    .waitFor({ state: "visible", timeout: 5000 });
}

async function openMobileSheet(page, expanded, timings) {
  const sheet = page.locator(".mobile-controls-sheet");

  await timeStage(timings, "menuValidation", async () => {
    if (expanded) {
      const className = await sheet.evaluate((element) => element.className);

      if (!className.includes("expanded")) {
        if ((await sheet.evaluate((element) => element.className)).includes("hidden")) {
          await clickFirstVisible(page.getByRole("button", { name: "Menu" }), "Menu");
          await page.waitForFunction(
            () => document.querySelector(".mobile-controls-sheet")?.className.includes("compact"),
            undefined,
            { timeout: 5000 }
          );
        }

        await page.locator(".mobile-sheet-handle").click();
        await page.waitForFunction(
          () => document.querySelector(".mobile-controls-sheet")?.className.includes("expanded"),
          undefined,
          { timeout: 5000 }
        );
      }

      return;
    }

    if ((await sheet.evaluate((element) => element.className)).includes("hidden")) {
      await clickFirstVisible(page.getByRole("button", { name: "Menu" }), "Menu");
      await page.waitForFunction(
        () => document.querySelector(".mobile-controls-sheet")?.className.includes("compact"),
        undefined,
        { timeout: 5000 }
      );
    }
  });
}

async function closeMobileSheet(page, timings) {
  const sheet = page.locator(".mobile-controls-sheet");
  const className = await sheet.evaluate((element) => element.className);

  if (!className.includes("hidden")) {
    await timeStage(timings, "menuValidation", async () => {
      await clickFirstVisible(
        page.locator(".mobile-controls-sheet > .mobile-sheet-close"),
        "mobile sheet close"
      );
      await page.waitForFunction(
        () => document.querySelector(".mobile-controls-sheet")?.className.includes("hidden"),
        undefined,
        { timeout: 5000 }
      );
    });
  }
}

async function waitForMobileHud(page, timings) {
  await timeStage(timings, "mobileHudValidation", () =>
    page.waitForFunction(
      () => {
        const hud = document.querySelector(".mobile-hud");

        return hud !== null && getComputedStyle(hud).display !== "none";
      },
      undefined,
      { timeout: 10000 }
    )
  );
}

async function waitForObjectSelection(page, label) {
  await page
    .locator(".focus-card, .mobile-focus-card, .mobile-selected-card")
    .filter({ hasText: label })
    .first()
    .waitFor({ state: "visible", timeout: 8000 })
    .catch(async () => {
      await page.getByText(label).first().waitFor({ state: "visible", timeout: 8000 });
    });
}

function assertValidationResult(result) {
  const telemetry = result.telemetry;

  if (telemetry.consoleErrors.length > 0) {
    throw new Error(`Console errors detected: ${telemetry.consoleErrors.join(" | ")}`);
  }

  if (telemetry.blockingNetworkFailures.length > 0) {
    throw new Error(
      `Blocking network failures detected: ${JSON.stringify(telemetry.blockingNetworkFailures)}`
    );
  }

  if (result.state.canvasCount !== 1) {
    throw new Error(`Expected exactly 1 canvas, got ${result.state.canvasCount}`);
  }

  if (!telemetry.sceneResponses.some((response) => response.ok)) {
    throw new Error("No successful /api/scene response was observed.");
  }
}

async function validateMobile(browser, viewport) {
  const timings = {};
  const pageStartedAt = now();
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true
  });
  const telemetry = createPageTelemetry(page);
  const prefix = `mobile-${viewport.width}x${viewport.height}`;
  const screenshots = [];
  let firstScene = null;
  let result = null;
  let neoRows = 0;

  try {
    firstScene = await waitForScene(page, timings);
    await waitForMobileHud(page, timings);
    screenshots.push(await capture(page, prefix, 1, "initial", timings));

    await page.mouse.move(viewport.width / 2, viewport.height / 2);
    await page.mouse.down();
    await page.mouse.move(viewport.width / 2 - 70, viewport.height / 2 + 40, { steps: 8 });
    await page.mouse.up();
    await page.mouse.wheel(0, -420);

    await openMobileSheet(page, false, timings);
    screenshots.push(await capture(page, prefix, 2, "sheet-compact", timings));

    await openMobileSheet(page, true, timings);
    screenshots.push(await capture(page, prefix, 3, "sheet-expanded", timings));

    const sheetButtons = page.locator(".mobile-controls-sheet button");
    await clickFirstVisible(sheetButtons.filter({ hasText: /^(Pause|Play)$/ }), "Play/Pause");
    await clickFirstVisible(sheetButtons.filter({ hasText: "Reverse" }), "Reverse");
    await clickFirstVisible(sheetButtons.filter({ hasText: "1,000x" }), "1,000x");

    const slider = page.locator(".mobile-controls-sheet input[type='range']").first();
    if (await slider.isVisible()) {
      await slider.evaluate((element) => {
        element.value = "28";
        element.dispatchEvent(new Event("input", { bubbles: true }));
        element.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }

    await selectCatalogBody(page, "Earth");
    await waitForObjectSelection(page, "Earth");
    screenshots.push(await capture(page, prefix, 4, "earth-selected", timings));
    await clickFirstVisible(page.getByRole("button", { name: /More Info/i }), "Earth More Info");
    await page.locator(".mobile-more-info-sheet").waitFor({ state: "visible", timeout: 8000 });
    screenshots.push(await capture(page, prefix, 5, "earth-more-info", timings));
    await clickFirstVisible(
      page.locator(".mobile-more-info-sheet .mobile-sheet-close"),
      "Earth More Info close"
    );

    await openMobileSheet(page, true, timings);
    await selectCatalogBody(page, "Saturn");
    await waitForObjectSelection(page, "Saturn");
    screenshots.push(await capture(page, prefix, 6, "saturn-selected", timings));
    await clickFirstVisible(page.getByRole("button", { name: /More Info/i }), "Saturn More Info");
    await page.locator(".mobile-more-info-sheet").waitFor({ state: "visible", timeout: 8000 });
    screenshots.push(await capture(page, prefix, 7, "saturn-more-info", timings));
    await clickFirstVisible(
      page.locator(".mobile-more-info-sheet .mobile-sheet-close"),
      "Saturn More Info close"
    );

    await openMobileSheet(page, true, timings);
    await selectMobileViewMode(page, "Educational", timings);
    await clickFirstVisible(page.getByRole("button", { name: "NEOs" }), "NEOs catalog filter");
    neoRows = await page.locator("button.object-row").count();
    await closeMobileSheet(page, timings);
    screenshots.push(await capture(page, prefix, 8, "final", timings));

    result = {
      firstScene,
      neoRows,
      screenshots,
      state: await collectPageState(page),
      telemetry,
      timingsMs: timings,
      viewport
    };
  } finally {
    await timeStage(timings, "cleanup", () => page.close());
  }

  result.timingsMs = { ...timings, total: now() - pageStartedAt };
  assertValidationResult(result);
  return result;
}

async function validateDesktop(browser) {
  const timings = {};
  const pageStartedAt = now();
  const page = await browser.newPage({ viewport: desktopViewport });
  const telemetry = createPageTelemetry(page);
  const screenshots = [];
  let firstScene = null;
  let result = null;

  try {
    firstScene = await waitForScene(page, timings);
    screenshots.push(await capture(page, "desktop-1440x900", 1, "initial", timings));
    await openDesktopMenu(page);
    await selectCatalogBody(page, "Earth");
    await waitForObjectSelection(page, "Earth");
    screenshots.push(await capture(page, "desktop-1440x900", 2, "earth-selected", timings));
    await clickFirstVisible(page.getByRole("button", { name: /More info/i }), "desktop More info");
    await page.locator(".focus-card.expanded").waitFor({ state: "visible", timeout: 8000 });
    screenshots.push(await capture(page, "desktop-1440x900", 3, "more-info", timings));

    result = {
      firstScene,
      screenshots,
      state: await collectPageState(page),
      telemetry,
      timingsMs: timings,
      viewport: desktopViewport
    };
  } finally {
    await timeStage(timings, "cleanup", () => page.close());
  }

  result.timingsMs = { ...timings, total: now() - pageStartedAt };
  assertValidationResult(result);
  return result;
}

async function validateMobileSmoke(browser) {
  const viewport = mobileViewports[0];
  const timings = {};
  const pageStartedAt = now();
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true
  });
  const telemetry = createPageTelemetry(page);
  const screenshots = [];
  let result = null;

  try {
    const firstScene = await waitForScene(page, timings);
    await waitForMobileHud(page, timings);
    screenshots.push(await capture(page, "smoke-mobile-390x844", 1, "initial", timings));

    await openMobileSheet(page, true, timings);
    const menuState = await collectPageState(page);
    screenshots.push(await capture(page, "smoke-mobile-390x844", 2, "menu-open", timings));

    await selectCatalogBody(page, "Earth");
    await waitForObjectSelection(page, "Earth");
    await closeMobileSheet(page, timings);

    result = {
      firstScene,
      objectSelection: "Earth",
      screenshots,
      state: await collectPageState(page),
      telemetry,
      timingsMs: timings,
      viewport,
      visualChecks: {
        menuOpened:
          typeof menuState.bottomSheetClassName === "string" &&
          menuState.bottomSheetClassName.includes("expanded"),
        mobileHudVisible: menuState.mobileHudDisplay !== "none"
      }
    };
  } finally {
    await timeStage(timings, "cleanup", () => page.close());
  }

  result.timingsMs = { ...timings, total: now() - pageStartedAt };
  assertValidationResult(result);

  if (!result.visualChecks.mobileHudVisible) {
    throw new Error("Mobile HUD is not visible in smoke validation.");
  }

  if (!result.visualChecks.menuOpened) {
    throw new Error("Mobile menu did not open in smoke validation.");
  }

  return result;
}

async function main() {
  await fs.mkdir(screenshotDir, { recursive: true });

  const runStartedAt = now();
  const runTimings = {};
  const browser = await timeStage(runTimings, "startup", () => chromium.launch());
  const startedAt = new Date().toISOString();
  const results = {
    baseUrl,
    mode: validationMode,
    desktop: null,
    mobile: [],
    smoke: null,
    startedAt,
    timingsMs: runTimings
  };

  try {
    if (isSmokeRun) {
      results.smoke = await validateMobileSmoke(browser);
    } else {
      for (const viewport of mobileViewports) {
        results.mobile.push(await validateMobile(browser, viewport));
      }

      results.desktop = await validateDesktop(browser);
    }
  } finally {
    await timeStage(runTimings, "cleanup", () => browser.close());
  }

  results.completedAt = new Date().toISOString();
  results.timingsMs = { ...runTimings, total: now() - runStartedAt };

  const resultPath = path.join(screenshotDir, "validation-results.json");
  await fs.writeFile(resultPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ resultPath, screenshots: screenshotDir }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
