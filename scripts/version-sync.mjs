#!/usr/bin/env bun

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import {
  formatSbomVersion,
  isRecord,
  parsePackageManifest,
} from "./release-json.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

function repoPath(...segments) {
  return path.join(ROOT, ...segments);
}

/** @param {string} filePath */
function readText(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function writeText(filePath, content) {
  fs.writeFileSync(filePath, content);
}

function readPackageManifest(filePath) {
  return parsePackageManifest(readText(filePath));
}

function writeJson(filePath, value) {
  writeText(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function readVersion() {
  return readText(repoPath("VERSION")).trim();
}

/** @param {string} filePath */
function fileExists(filePath) {
  return fs.existsSync(filePath);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** @param {string} content @param {RegExp} matcher @param {string} replacement @param {string} filePath */
function replaceRequired(content, matcher, replacement, filePath) {
  if (!matcher.test(content)) {
    throw new Error(`Expected to match ${matcher} in ${filePath}`);
  }
  return content.replace(matcher, replacement);
}

/** @param {string} content @param {RegExp} matcher @param {string} replacement */
function replaceIfPresent(content, matcher, replacement) {
  return matcher.test(content)
    ? content.replace(matcher, replacement)
    : content;
}

/** @param {{command: string, explicitVersion?: string, packageVersion: string, tag?: string, versionFileVersion: string}} options */
export const resolveVersion = ({
  command,
  explicitVersion,
  packageVersion,
  tag,
  versionFileVersion,
}) =>
  explicitVersion ??
  tag?.replace(/^v/, "") ??
  (command === "sync" ? packageVersion : versionFileVersion);

/** @param {{ content: string, filePath: string, sourceVersion: string, targetVersion: string }} options */
export const replaceLoaderVersion = ({
  content,
  filePath,
  sourceVersion,
  targetVersion,
}) => {
  if (!content.includes(sourceVersion)) {
    throw new Error(`Expected ${filePath} to contain ${sourceVersion}`);
  }
  return content.replaceAll(sourceVersion, targetVersion);
};

/** @param {string} name */
function encodedScopedPackageName(name) {
  if (!name.startsWith("@")) {
    return name;
  }

  const [scope, packageName] = name.slice(1).split("/");
  return `%40${scope}/${packageName}`;
}

function npmPurlCandidates(name, version) {
  return [
    `pkg:npm/${name}@${version}`,
    `pkg:npm/${encodedScopedPackageName(name)}@${version}`,
  ];
}

function npmPurlPrefixes(name) {
  return [`pkg:npm/${name}@`, `pkg:npm/${encodedScopedPackageName(name)}@`];
}

/** @param {string} bunLock @param {string} packageName */
function readBunLockVersion(bunLock, packageName) {
  const escaped = escapeRegex(packageName);
  const patterns = [
    new RegExp(`"${escaped}": "([^"]+)"`),
    new RegExp(`"${escaped}": \\["${escaped}@([^"]+)"`),
  ];

  for (const pattern of patterns) {
    const match = bunLock.match(pattern);
    if (match) {
      return match[1];
    }
  }

  return null;
}

/**
 * @param {unknown} value
 * @param {Set<string>} expectedPurls
 * @param {string} expectedVersion
 * @param {string[]} results
 */
function collectSbomVersionDrift(
  value,
  expectedPurls,
  expectedVersion,
  results,
) {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectSbomVersionDrift(item, expectedPurls, expectedVersion, results);
    }
    return;
  }

  if (typeof value !== "object" || value === null) {
    return;
  }

  const purl = "purl" in value ? value.purl : undefined;
  const version = "version" in value ? value.version : undefined;
  if (
    typeof purl === "string" &&
    expectedPurls.has(purl) &&
    version !== expectedVersion
  ) {
    results.push(`${purl}: version=${formatSbomVersion(version)}`);
  }

  for (const child of Object.values(value)) {
    collectSbomVersionDrift(child, expectedPurls, expectedVersion, results);
  }
}

function replaceSbomVersionForPurl(provenanceSbom, purl, nextVersion) {
  return provenanceSbom.replace(
    new RegExp(
      `("purl": "${escapeRegex(purl)}",\\n\\s+"type": "[^"]+",\\n\\s+"version": ")[^"]+(")`,
      "g",
    ),
    `$1${nextVersion}$2`,
  );
}

function packageMeta() {
  const root = readPackageManifest(repoPath("package.json"));
  const cargoTomlPath = repoPath("Cargo.toml");
  const [scope, baseName] = root.name.split("/");
  if (!scope || !baseName) {
    throw new Error(`Expected scoped package name, got ${root.name}`);
  }

  return {
    root,
    optionalPrefix: `${scope}/${baseName}-`,
    packageJsonPath: repoPath("package.json"),
    cargoTomlPath,
    cargoLockPath: repoPath("Cargo.lock"),
    fuzzCargoLockPath: repoPath("fuzz", "Cargo.lock"),
    fuzzCargoTomlPath: repoPath("fuzz", "Cargo.toml"),
    bunLockPath: repoPath("bun.lock"),
    indexCjsPath: repoPath("index.cjs"),
    provenanceSbomPath: repoPath("provenance", "sbom.cdx.json"),
    wasmManifestPath: repoPath("wasm", "package.json"),
  };
}

function workspaceCargoTomlPaths() {
  const paths = [repoPath("Cargo.toml")];
  const cratesPath = repoPath("crates");
  if (!fileExists(cratesPath)) {
    return paths;
  }

  for (const entry of fs.readdirSync(cratesPath, {
    withFileTypes: true,
  })) {
    if (!entry.isDirectory()) {
      continue;
    }
    const cargoTomlPath = repoPath("crates", entry.name, "Cargo.toml");
    if (fileExists(cargoTomlPath)) {
      paths.push(cargoTomlPath);
    }
  }

  return paths;
}

/** @param {string[]} paths */
function readCargoWorkspace(paths) {
  const manifests = paths.map((filePath) => {
    const source = readText(filePath);
    const document = Bun.TOML.parse(source);
    if (!isRecord(document) || !isRecord(document["package"])) {
      throw new Error(`Missing Cargo package in ${filePath}`);
    }
    const pkg = document["package"];
    const name = pkg["name"];
    if (typeof name !== "string" || !name) {
      throw new Error(`Missing Cargo package name in ${filePath}`);
    }
    // The Rust policy generator records ownership in the leading comments.
    const header = source.match(/^(?:#[^\n]*\n)*/u)?.[0] ?? "";
    const versions = new Map([["version", pkg]]);
    return {
      filePath,
      document,
      header,
      name,
      publish: pkg["publish"],
      versions,
    };
  });
  const cargoNames = manifests.map(({ name }) => name);
  for (const { document, filePath, versions } of manifests) {
    for (const section of [
      "dependencies",
      "dev-dependencies",
      "build-dependencies",
    ]) {
      const dependencies = document[section];
      if (!isRecord(dependencies)) continue;
      for (const [key, dependency] of Object.entries(dependencies)) {
        const name =
          isRecord(dependency) && typeof dependency["package"] === "string"
            ? dependency["package"]
            : key;
        if (!cargoNames.includes(name)) continue;
        if (!isRecord(dependency)) {
          throw new Error(
            `${filePath}: expected a workspace dependency table for ${section}.${key}`,
          );
        }
        versions.set(`${section}.${key}.version`, dependency);
      }
    }
  }
  return { manifests, cargoNames };
}

/** @param {string[]} paths
 * @param {string} nextVersion */
export function syncCargoManifestVersions(paths, nextVersion) {
  const { manifests, cargoNames } = readCargoWorkspace(paths);
  for (const { filePath, document, header, versions } of manifests) {
    for (const table of versions.values()) table["version"] = nextVersion;
    writeText(filePath, header + Bun.TOML.stringify(document));
  }
  return cargoNames;
}

function platformPackageManifests() {
  return fs
    .readdirSync(repoPath("npm"), {
      withFileTypes: true,
    })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const manifestPath = repoPath("npm", entry.name, "package.json");
      return {
        manifestPath,
        manifest: readPackageManifest(manifestPath),
      };
    })
    .sort((left, right) =>
      left.manifest.name.localeCompare(right.manifest.name),
    );
}

/** @param {string} source
 * @param {string} expectedVersion */
export function bindingVersionsMatch(source, expectedVersion) {
  // Checked-in loaders compare directly. N-API CLI 3.12 strips build metadata first.
  const checks = source.matchAll(
    /\b(?:bindingPackageVersion|__napiStripBuildMetadata\(bindingPackageVersion\)) !== '([^']+)'/gu,
  );
  let found = false;
  for (const [, version] of checks) {
    if (version !== expectedVersion) return false;
    found = true;
  }
  return found;
}

/** @param {string} expectedVersion */
function mismatches(expectedVersion) {
  const meta = packageMeta();
  const platforms = platformPackageManifests();
  const results = [];
  const versionFileVersion = readVersion();

  if (versionFileVersion !== expectedVersion) {
    results.push(`${repoPath("VERSION")}: version=${versionFileVersion}`);
  }
  if (meta.root.version !== expectedVersion) {
    results.push(`${meta.packageJsonPath}: version=${meta.root.version}`);
  }

  const platformPackageNames = new Set(
    platforms.map(({ manifest }) => manifest.name),
  );
  const sourceOptionalPackages = Object.keys(
    meta.root.optionalDependencies ?? {},
  ).filter(
    (name) =>
      platformPackageNames.has(name) || name.startsWith(meta.optionalPrefix),
  );
  for (const packageName of sourceOptionalPackages) {
    results.push(
      `${meta.packageJsonPath}: optionalDependencies.${packageName} should be release-generated`,
    );
  }

  const wasm = readPackageManifest(meta.wasmManifestPath);
  if (wasm.version !== expectedVersion) {
    results.push(`${meta.wasmManifestPath}: version=${wasm.version}`);
  }

  for (const { manifestPath, manifest } of platforms) {
    if (manifest.version !== expectedVersion) {
      results.push(`${manifestPath}: version=${manifest.version}`);
    }
    if (!manifest.name.startsWith(meta.optionalPrefix)) {
      results.push(`${manifestPath}: unexpected package name ${manifest.name}`);
    }
  }

  const { manifests, cargoNames } = readCargoWorkspace(
    workspaceCargoTomlPaths(),
  );
  for (const { filePath, publish, versions } of manifests) {
    for (const [field, table] of versions) {
      const version = table["version"];
      if (version !== expectedVersion) {
        results.push(`${filePath}: ${field}=${formatSbomVersion(version)}`);
      }
    }
    if (filePath === meta.cargoTomlPath && publish !== false) {
      results.push(`${filePath}: root N-API crate must remain private`);
    }
    if (
      filePath === repoPath("crates", "core", "Cargo.toml") &&
      (!Array.isArray(publish) ||
        publish.length !== 1 ||
        publish[0] !== "crates-io")
    ) {
      results.push(`${filePath}: core crate must publish only to crates.io`);
    }
  }

  const cargoLock = readText(meta.cargoLockPath);
  for (const cargoName of cargoNames) {
    const cargoLockMatch = cargoLock.match(
      new RegExp(
        `\\[\\[package\\]\\]\\nname = "${escapeRegex(cargoName)}"\\nversion = "([^"]+)"`,
      ),
    );
    if (!cargoLockMatch || cargoLockMatch[1] !== expectedVersion) {
      results.push(
        `${meta.cargoLockPath}: ${cargoName}.version=${cargoLockMatch?.[1] ?? "<missing>"}`,
      );
    }
  }

  // The fuzz crate has its own lockfile, which records the core version.
  const fuzzCargoLock = readText(meta.fuzzCargoLockPath);
  const fuzzCoreVersion = fuzzCargoLock.match(
    /\[\[package\]\]\nname = "stella-fuzzy-search-core"\nversion = "([^"]+)"/,
  )?.[1];
  if (fuzzCoreVersion !== expectedVersion) {
    results.push(
      `${meta.fuzzCargoLockPath}: stella-fuzzy-search-core.version=${formatSbomVersion(fuzzCoreVersion)}`,
    );
  }

  const bunLock = readText(meta.bunLockPath);
  for (const packageName of platformPackageNames) {
    const lockfileVersion = readBunLockVersion(bunLock, packageName);
    if (lockfileVersion !== null) {
      results.push(
        `${meta.bunLockPath}: ${packageName}=${lockfileVersion}; expected release-generated`,
      );
    }
  }

  if (fileExists(meta.indexCjsPath)) {
    const indexCjs = readText(meta.indexCjsPath);
    if (!bindingVersionsMatch(indexCjs, expectedVersion)) {
      results.push(
        `${meta.indexCjsPath}: native binding guard not updated to ${expectedVersion}`,
      );
    }
    if (!indexCjs.includes(`expected ${expectedVersion} but got`)) {
      results.push(
        `${meta.indexCjsPath}: expected version string ${expectedVersion}`,
      );
    }
  }

  if (fileExists(meta.provenanceSbomPath)) {
    const provenanceSbom = readText(meta.provenanceSbomPath);
    const expectedPurls = new Set([
      ...npmPurlCandidates(meta.root.name, expectedVersion),
      ...cargoNames.map(
        (cargoName) => `pkg:cargo/${cargoName}@${expectedVersion}`,
      ),
    ]);
    const hasRootNpmComponent = npmPurlPrefixes(meta.root.name).some((prefix) =>
      provenanceSbom.includes(prefix),
    );
    if (
      hasRootNpmComponent &&
      !npmPurlCandidates(meta.root.name, expectedVersion).some((candidate) =>
        provenanceSbom.includes(candidate),
      )
    ) {
      results.push(
        `${meta.provenanceSbomPath}: npm purl not updated to ${expectedVersion}`,
      );
    }
    for (const cargoName of cargoNames) {
      if (
        !provenanceSbom.includes(`pkg:cargo/${cargoName}@${expectedVersion}`)
      ) {
        results.push(
          `${meta.provenanceSbomPath}: ${cargoName} cargo purl not updated to ${expectedVersion}`,
        );
      }
    }

    const sbomVersionDrift = [];
    collectSbomVersionDrift(
      JSON.parse(provenanceSbom),
      expectedPurls,
      expectedVersion,
      sbomVersionDrift,
    );
    for (const drift of sbomVersionDrift) {
      results.push(`${meta.provenanceSbomPath}: ${drift}`);
    }
  }

  return results;
}

/** @param {string} nextVersion */
function syncVersion(nextVersion) {
  const meta = packageMeta();
  const platforms = platformPackageManifests();
  const previousVersion = readVersion();

  writeText(repoPath("VERSION"), `${nextVersion}\n`);
  meta.root.version = nextVersion;
  if (meta.root.optionalDependencies !== undefined) {
    const platformPackageNames = new Set(
      platforms.map(({ manifest }) => manifest.name),
    );
    const retainedOptionalDependencies = Object.fromEntries(
      Object.entries(meta.root.optionalDependencies).filter(
        ([packageName]) =>
          !platformPackageNames.has(packageName) &&
          !packageName.startsWith(meta.optionalPrefix),
      ),
    );
    if (Object.keys(retainedOptionalDependencies).length > 0) {
      meta.root.optionalDependencies = retainedOptionalDependencies;
    } else {
      delete meta.root.optionalDependencies;
    }
  }
  writeJson(meta.packageJsonPath, meta.root);

  const wasmManifest = readPackageManifest(meta.wasmManifestPath);
  wasmManifest.version = nextVersion;
  writeJson(meta.wasmManifestPath, wasmManifest);

  for (const { manifestPath, manifest } of platforms) {
    manifest.version = nextVersion;
    writeJson(manifestPath, manifest);
  }

  const cargoNames = syncCargoManifestVersions(
    workspaceCargoTomlPaths(),
    nextVersion,
  );

  for (const cargoName of cargoNames) {
    execFileSync(
      "cargo",
      ["update", "-p", cargoName, "--precise", nextVersion],
      { stdio: "inherit" },
    );
  }
  execFileSync("cargo", ["metadata", "--no-deps", "--format-version", "1"], {
    stdio: "ignore",
  });
  execFileSync(
    "cargo",
    [
      "update",
      "--manifest-path",
      meta.fuzzCargoTomlPath,
      "-p",
      "stella-fuzzy-search-core",
      "--precise",
      nextVersion,
    ],
    { stdio: "inherit" },
  );

  if (fileExists(meta.indexCjsPath)) {
    const indexCjs = replaceLoaderVersion({
      content: readText(meta.indexCjsPath),
      filePath: meta.indexCjsPath,
      sourceVersion: previousVersion,
      targetVersion: nextVersion,
    });
    writeText(meta.indexCjsPath, indexCjs);
  }

  if (fileExists(meta.provenanceSbomPath)) {
    let provenanceSbom = readText(meta.provenanceSbomPath);
    for (const prefix of npmPurlPrefixes(meta.root.name)) {
      provenanceSbom = replaceIfPresent(
        provenanceSbom,
        new RegExp(`${escapeRegex(prefix)}[^"\\s<]+`, "g"),
        `${prefix}${nextVersion}`,
      );
    }
    for (const cargoName of cargoNames) {
      provenanceSbom = replaceRequired(
        provenanceSbom,
        new RegExp(`pkg:cargo/${escapeRegex(cargoName)}@[^"\\s<]+`, "g"),
        `pkg:cargo/${cargoName}@${nextVersion}`,
        meta.provenanceSbomPath,
      );
    }
    for (const purl of [
      ...npmPurlCandidates(meta.root.name, nextVersion),
      ...cargoNames.map((cargoName) => `pkg:cargo/${cargoName}@${nextVersion}`),
    ]) {
      provenanceSbom = replaceSbomVersionForPurl(
        provenanceSbom,
        purl,
        nextVersion,
      );
    }
    for (const cargoName of cargoNames) {
      provenanceSbom = replaceIfPresent(
        provenanceSbom,
        new RegExp(
          `("purl": "pkg:cargo/${escapeRegex(cargoName)}@${escapeRegex(nextVersion)}",\\n\\s+"type": "[^"]+",\\n\\s+"version": ")[^"]+(")`,
          "g",
        ),
        `$1${nextVersion}$2`,
      );
    }
    writeText(meta.provenanceSbomPath, provenanceSbom);
  }
}

function parseArgs() {
  const [command, ...rest] = process.argv.slice(2);
  /** @type {Map<string, string>} */
  const args = new Map();
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (token === "--version") {
      const value = rest[i + 1];
      if (value == null) {
        throw new Error("Missing value for --version");
      }
      args.set("version", value);
      i += 1;
      continue;
    }
    if (token === "--tag") {
      const value = rest[i + 1];
      if (value == null) {
        throw new Error("Missing value for --tag");
      }
      args.set("tag", value);
      i += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${token}`);
  }
  return { command, args };
}

function main() {
  const { command, args } = parseArgs();

  if (command !== "sync" && command !== "check") {
    console.error(
      "Usage: bun scripts/version-sync.mjs <sync|check> [--version <semver>] [--tag <git-tag>]",
    );
    process.exit(1);
  }

  const version = resolveVersion({
    command,
    explicitVersion: args.get("version"),
    packageVersion: packageMeta().root.version,
    tag: args.get("tag"),
    versionFileVersion: readVersion(),
  });

  if (command === "sync") {
    syncVersion(version);
    return;
  }

  const drift = mismatches(version);
  if (drift.length > 0) {
    console.error("Version drift detected:");
    for (const mismatch of drift) {
      console.error(`- ${mismatch}`);
    }
    process.exit(1);
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}
