import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const bundleDir = join(rootDir, "api", ".bundle");
const assetDir = join(rootDir, "api-assets");
const generatedFunctionFile = join(rootDir, "api", "vercel-handler.generated.js");

await mkdir(join(rootDir, "api"), { recursive: true });
await rm(assetDir, { force: true, recursive: true });
await mkdir(assetDir, { recursive: true });

const bundleEntries = await readdir(bundleDir);

for (const entry of bundleEntries) {
  if (entry === "index.js" || entry === "package.json") {
    continue;
  }

  await copyFile(join(bundleDir, entry), join(assetDir, entry));
}

const bundledSource = await readFile(join(bundleDir, "index.js"), "utf8");
const patchedSource = bundledSource
  .replace('return "" + chunkId + ".index.js";', 'return "../api-assets/" + chunkId + ".index.js";')
  .replace(
    '__nccwpck_require__.ab = new URL(\'.\', import.meta.url).pathname.slice(import.meta.url.match(/^file:\\/\\/\\/\\w:/) ? 1 : 0, -1) + "/";',
    '__nccwpck_require__.ab = new URL("../api-assets/", import.meta.url).pathname.slice(import.meta.url.match(/^file:\\/\\/\\/\\w:/) ? 1 : 0, -1) + "/";',
  )
  .replaceAll("join(__dirname, 'worker.js')", "join(__dirname, '..', 'api-assets', 'worker.js')");

await writeFile(generatedFunctionFile, patchedSource);
