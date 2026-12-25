import { access, copyFile, rm } from "node:fs/promises";

import manifest from "./package.json" with { type: "json" };
import { injectWasmFetchGuard } from "./src/wasm-fetch-guard.ts";
import wasmManifest from "./wasm/package.json" with { type: "json" };

const binary = "fuzzy-search.wasm32-wasi.wasm";
const output = "wasm/dist";
const browser = {
  target: "browser",
  define: { process: "undefined" },
  outdir: output,
  packages: "external",
  naming: "[name].mjs",
  sourcemap: "linked",
} satisfies Omit<Bun.BuildConfig, "entrypoints">;

if (import.meta.main) {
  await rm("dist", { recursive: true, force: true });
  await rm(output, { recursive: true, force: true });
  const native = await Bun.build({
    entrypoints: ["src/index.ts"],
    target: "node",
    outdir: "dist",
    packages: "external",
    // Bun matches this against the build directory. The emitted import
    // must keep resolving the separate loader one level above dist.
    external: ["./index.cjs"],
    naming: "[name].mjs",
    sourcemap: "linked",
    dts: true,
  });
  for (const artifact of native.outputs) {
    if (artifact.kind !== "entry-point" && artifact.kind !== "aot-source")
      continue;
    if (!(await artifact.text()).includes('"../index.cjs"')) {
      throw new Error(`Missing external native loader in ${artifact.path}`);
    }
  }
  await Bun.build({
    ...browser,
    entrypoints: ["src/wasm.ts", "src/vite.ts"],
    dts: true,
    plugins: [
      {
        name: "stll-wasm-fetch-guard",
        setup(build) {
          build.onLoad({ filter: /\.wasi-browser\.js$/u }, async ({ path }) => {
            const code = await Bun.file(path).text();
            const contents = injectWasmFetchGuard(
              code,
              path,
              "@stll/fuzzy-search-wasm",
            );
            if (contents === null)
              throw new Error(`Missing WASM fetch guard in ${path}`);
            return { contents, loader: "js" };
          });
        },
      },
    ],
  });
  await Bun.build({ ...browser, entrypoints: ["wasi-worker-browser.mjs"] });
  await copyFile(binary, `${output}/${binary}`);
  // Bun can omit typed bundles while still emitting JS and declarations.
  await access(manifest.exports["."].aot);
  await access(`wasm/${wasmManifest.exports["./vite"].aot}`);
}
