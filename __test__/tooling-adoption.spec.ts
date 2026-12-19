import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { bunRules, bunTestRules, library } from "@stll/oxlint-config";
import {
  portableSafetyPluginSpecifiers,
  portableSafetyRules,
} from "@stll/oxlint-plugin";

import config from "../oxlint.config";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("portable safety rules apply to source and every shared override", () => {
  expect(config.jsPlugins).toEqual(
    expect.arrayContaining(portableSafetyPluginSpecifiers),
  );
  expect(config.rules).toMatchObject({ ...bunRules, ...portableSafetyRules });
  expect(config.overrides).toEqual(
    library({
      rules: { ...bunRules, ...portableSafetyRules },
      overrides: [
        {
          files: ["**/*.{test,spec}.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
          rules: bunTestRules,
        },
      ],
    }).overrides,
  );
  expect(config.options).toEqual(library().options);
});

test("the shared detector fails closed for unavailable history", () => {
  const result = JSON.parse(
    execFileSync(
      "bunx",
      [
        "--no-install",
        "stll-toolchain-changed",
        "--since",
        "missing-toolchain-history",
      ],
      { encoding: "utf8" },
    ),
  );
  expect(result).toMatchObject({
    changed: true,
    status: "unreadable",
  });
});

test("generated cloud setup is a fixed point and preserves the startup hook", () => {
  const paths = [".agents/cloud-setup.sh", ".claude/settings.json"];
  const before = paths.map(read);
  execFileSync("bunx", ["--no-install", "stll-cloud-setup"]);
  expect(paths.map(read)).toEqual(before);
  expect(before.at(0)).toContain("--frozen-lockfile");
  expect(before.at(1)).toContain("CLAUDE_CODE_REMOTE");
  expect(before.at(1)).toContain(".agents/cloud-setup.sh");
});

test("cloud setup uses the shared compiler without an additional Hawk toolchain", () => {
  const setup = read(".agents/cloud-setup.sh");
  expect(setup).toContain(
    "toolchain install 1.100.1 --profile minimal --no-self-update",
  );
  expect(setup).not.toContain("1.97.1");
});

test("generated Dependabot coverage is a fixed point including standalone WASM manifests", () => {
  const before = read(".github/dependabot.yml");
  execFileSync("bunx", ["--no-install", "stll-dependabot"]);
  expect(read(".github/dependabot.yml")).toEqual(before);
  expect(before).toContain(
    [
      "  - package-ecosystem: bun",
      "    directories:",
      "      - /",
      "      - /__test__/browser",
      "      - /npm/wasm32-wasi",
      "      - /wasm",
    ].join("\n"),
  );
});
