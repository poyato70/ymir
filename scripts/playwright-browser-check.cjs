#!/usr/bin/env node

let chromium;

try {
  ({ chromium } = require("playwright"));
} catch (error) {
  console.error("Could not import playwright. Run: pnpm install");
  console.error(error);
  process.exit(1);
}

async function main() {
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(
      "data:text/html,%3C!doctype%20html%3E%3Ctitle%3EYmir%20Playwright%20Check%3C%2Ftitle%3E%3Ch1%3Eok%3C%2Fh1%3E"
    );

    const text = await page.locator("h1").textContent();

    if (text !== "ok") {
      throw new Error(`Unexpected page text: ${text ?? "null"}`);
    }

    console.log(JSON.stringify({ chromiumLaunch: true, importPlaywright: true, pageText: text }));
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(
    "Playwright imported, but Chromium could not launch. Run: pnpm exec playwright install chromium"
  );
  console.error(error);
  process.exit(1);
});
