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
const screenshotDir = path.join(repoRoot, "docs", "current-state", "screenshots", "mobile-refactor");
const baseUrl = process.env.YMIR_BASE_URL ?? "http://localhost:5173/";
const mobileViewports = [
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 430, height: 932 }
];
const desktopViewport = { width: 1440, height: 900 };

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const screenshotName = (prefix, index, label) =>
  `${prefix}-${String(index).padStart(2, "0")}-${label}.png`;

async function capture(page, prefix, index, label) {
  const fileName = screenshotName(prefix, index, label);
  await page.screenshot({ fullPage: true, path: path.join(screenshotDir, fileName) });
  return fileName;
}

async function waitForScene(page) {
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await page.locator("canvas").first().waitFor({ state: "visible", timeout: 30000 });
  await delay(1600);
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
      bottomSheetPointerEvents: bottomSheet === null ? null : getComputedStyle(bottomSheet).pointerEvents,
      canvasCount: canvasElements.length,
      canvasHeight: canvasRect?.height ?? 0,
      canvasWidth: canvasRect?.width ?? 0,
      hiddenBackdropPointerEvents: backdrop === null ? null : getComputedStyle(backdrop).pointerEvents,
      hudText: mobileHud?.textContent?.replace(/\s+/g, " ").trim() ?? null,
      mobileHudDisplay: mobileHud === null ? null : getComputedStyle(mobileHud).display,
      sceneElementAtCenter: document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)?.tagName ?? null,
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

async function openMobileSheet(page, expanded) {
  const sheet = page.locator(".mobile-controls-sheet");

  if (expanded) {
    const className = await sheet.evaluate((element) => element.className);

    if (!className.includes("expanded")) {
      if ((await sheet.evaluate((element) => element.className)).includes("hidden")) {
        await clickFirstVisible(page.getByRole("button", { name: "Menu" }), "Menu");
        await delay(250);
      }

      await page.locator(".mobile-sheet-handle").click();
      await delay(250);
    }

    return;
  }

  if ((await sheet.evaluate((element) => element.className)).includes("hidden")) {
    await clickFirstVisible(page.getByRole("button", { name: "Menu" }), "Menu");
    await delay(250);
  }
}

async function closeMobileSheet(page) {
  const sheet = page.locator(".mobile-controls-sheet");
  const className = await sheet.evaluate((element) => element.className);

  if (!className.includes("hidden")) {
    await clickFirstVisible(page.locator(".mobile-controls-sheet > .mobile-sheet-close"), "mobile sheet close");
    await delay(250);
  }
}

async function validateMobile(browser, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const errors = [];
  const networkErrors = [];
  const prefix = `mobile-${viewport.width}x${viewport.height}`;
  const screenshots = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });

  page.on("requestfailed", (request) => {
    networkErrors.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? "failed"}`);
  });

  await waitForScene(page);
  screenshots.push(await capture(page, prefix, 1, "initial"));

  await page.mouse.move(viewport.width / 2, viewport.height / 2);
  await page.mouse.down();
  await page.mouse.move(viewport.width / 2 - 70, viewport.height / 2 + 40, { steps: 8 });
  await page.mouse.up();
  await page.mouse.wheel(0, -420);

  await openMobileSheet(page, false);
  screenshots.push(await capture(page, prefix, 2, "sheet-compact"));

  await openMobileSheet(page, true);
  screenshots.push(await capture(page, prefix, 3, "sheet-expanded"));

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
  await delay(500);
  screenshots.push(await capture(page, prefix, 4, "earth-selected"));
  await clickFirstVisible(page.getByRole("button", { name: /More Info/i }), "Earth More Info");
  await delay(350);
  screenshots.push(await capture(page, prefix, 5, "earth-more-info"));
  await clickFirstVisible(page.locator(".mobile-more-info-sheet .mobile-sheet-close"), "Earth More Info close");

  await openMobileSheet(page, true);
  await selectCatalogBody(page, "Saturn");
  await delay(500);
  screenshots.push(await capture(page, prefix, 6, "saturn-selected"));
  await clickFirstVisible(page.getByRole("button", { name: /More Info/i }), "Saturn More Info");
  await delay(350);
  screenshots.push(await capture(page, prefix, 7, "saturn-more-info"));
  await clickFirstVisible(page.locator(".mobile-more-info-sheet .mobile-sheet-close"), "Saturn More Info close");

  await openMobileSheet(page, true);
  await clickFirstVisible(page.getByRole("button", { name: "NEOs" }), "NEOs catalog filter");
  const neoRows = await page.locator("button.object-row").count();
  await closeMobileSheet(page);
  await delay(250);
  screenshots.push(await capture(page, prefix, 8, "final"));

  const state = await collectPageState(page);
  await page.close();

  return {
    consoleErrors: errors,
    networkErrors,
    neoRows,
    screenshots,
    state,
    viewport
  };
}

async function validateDesktop(browser) {
  const page = await browser.newPage({ viewport: desktopViewport });
  const errors = [];
  const networkErrors = [];
  const screenshots = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });

  page.on("requestfailed", (request) => {
    networkErrors.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? "failed"}`);
  });

  await waitForScene(page);
  screenshots.push(await capture(page, "desktop-1440x900", 1, "initial"));
  await selectCatalogBody(page, "Earth");
  await delay(500);
  screenshots.push(await capture(page, "desktop-1440x900", 2, "earth-selected"));
  await clickFirstVisible(page.getByRole("button", { name: /More info/i }), "desktop More info");
  await delay(350);
  screenshots.push(await capture(page, "desktop-1440x900", 3, "more-info"));

  const state = await collectPageState(page);
  await page.close();

  return {
    consoleErrors: errors,
    networkErrors,
    screenshots,
    state,
    viewport: desktopViewport
  };
}

async function main() {
  await fs.mkdir(screenshotDir, { recursive: true });

  const browser = await chromium.launch();
  const startedAt = new Date().toISOString();
  const results = {
    baseUrl,
    desktop: null,
    mobile: [],
    startedAt
  };

  try {
    for (const viewport of mobileViewports) {
      results.mobile.push(await validateMobile(browser, viewport));
    }

    results.desktop = await validateDesktop(browser);
  } finally {
    await browser.close();
  }

  results.completedAt = new Date().toISOString();

  const resultPath = path.join(screenshotDir, "validation-results.json");
  await fs.writeFile(resultPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ resultPath, screenshots: screenshotDir }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
