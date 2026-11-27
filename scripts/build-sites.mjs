import { copyFile, mkdir, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { webAssets } from "../build/backend/web-assets.js";

const root = new URL("../", import.meta.url);
const assets = {};
for (const file of new Set(Object.values(webAssets).map(asset => asset.file))) {
  assets[file] = (await readFile(new URL("build/frontend/" + file, root))).toString("base64");
}
await rm(new URL("dist/", root), { force: true, recursive: true });
await mkdir(new URL("dist/.openai/", root), { recursive: true });
await build({
  stdin: {
    contents: `import { createSitesWorker } from "./build/sites/worker.js";\nexport default createSitesWorker(${JSON.stringify(assets)});`,
    resolveDir: fileURLToPath(root)
  },
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  outfile: fileURLToPath(new URL("dist/server/index.js", root))
});
await copyFile(new URL(".openai/hosting.json", root), new URL("dist/.openai/hosting.json", root));
