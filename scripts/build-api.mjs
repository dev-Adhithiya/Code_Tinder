import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverDir = path.join(root, "server");

mkdirSync(serverDir, { recursive: true });
copyFileSync(path.join(root, "server", "src", "schema.sql"), path.join(serverDir, "schema.sql"));

await esbuild.build({
  entryPoints: [path.join(root, "server", "src", "vercel.ts")],
  outfile: path.join(serverDir, "api-handler.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "bundle",
  banner: {
    js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);',
  },
});
