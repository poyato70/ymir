import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const generatedDir = fileURLToPath(new URL("../dist/generated/prisma", import.meta.url));

const hasKnownExtension = (specifier) => extname(specifier) !== "";

const fixSpecifiers = (source) =>
  source
    .replaceAll(/(from\s+["'])(\.\.?\/[^"']+)(["'])/g, (match, prefix, specifier, suffix) =>
      hasKnownExtension(specifier) ? match : `${prefix}${specifier}.js${suffix}`
    )
    .replaceAll(/(import\s*\(\s*["'])(\.\.?\/[^"']+)(["']\s*\))/g, (match, prefix, specifier, suffix) =>
      hasKnownExtension(specifier) ? match : `${prefix}${specifier}.js${suffix}`
    );

const walk = async (directory) => {
  const entries = await readdir(directory);

  await Promise.all(
    entries.map(async (entry) => {
      const fullPath = join(directory, entry);
      const info = await stat(fullPath);

      if (info.isDirectory()) {
        await walk(fullPath);
        return;
      }

      if (!entry.endsWith(".js")) {
        return;
      }

      const source = await readFile(fullPath, "utf8");
      const fixed = fixSpecifiers(source);

      if (fixed !== source) {
        await writeFile(fullPath, fixed);
      }
    })
  );
};

await walk(generatedDir);
