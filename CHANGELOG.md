# Changelog

## 1.4.5

### Patch Changes

- [#291](https://github.com/stella/fuzzy-search/pull/291) [`6f2657d`](https://github.com/stella/fuzzy-search/commit/6f2657d58f54ffffff1e522462140f8fdc205b1c) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Expose typed bundles to Bun AOT consumers for the native search and Vite plugin entries.

- [#288](https://github.com/stella/fuzzy-search/pull/288) [`fd9ad3d`](https://github.com/stella/fuzzy-search/commit/fd9ad3dd16fab7ca02146279c6ea4407909ecef7) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Use explicit bounds in the distance loops.

## 1.4.4

### Patch Changes

- [#285](https://github.com/stella/fuzzy-search/pull/285) [`740b402`](https://github.com/stella/fuzzy-search/commit/740b402e124c7eb40eab054886dc9a15c37aef92) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Share unchanged input characters and skip identity position maps for searches without diacritic normalization. Skip word segmentation when whole-word matching is disabled.

## 1.4.3

### Patch Changes

- [#270](https://github.com/stella/fuzzy-search/pull/270) [`c7b1422`](https://github.com/stella/fuzzy-search/commit/c7b142262b306c6d4f6ab2a13ecd12d5bdd7420e) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Build native and browser ESM packages and their declarations with Bun.

- [#266](https://github.com/stella/fuzzy-search/pull/266) [`d756831`](https://github.com/stella/fuzzy-search/commit/d7568311924a24295a4de21ac8eddd53bc613f0b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update napi, napi-derive, and napi-build dependencies.

- [#246](https://github.com/stella/fuzzy-search/pull/246) [`07d8a25`](https://github.com/stella/fuzzy-search/commit/07d8a255fcccbc2ae3aba3f7cb9892c8b69b06f4) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Move the WebAssembly packages to `@emnapi/core` and `@emnapi/runtime` 2.0.0-beta.3 with `@napi-rs/wasm-runtime` 1.2.7.

- [#245](https://github.com/stella/fuzzy-search/pull/245) [`4a10d4f`](https://github.com/stella/fuzzy-search/commit/4a10d4f9975423fa3f80d79c32437a7090f8196c) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Build the native binding with napi 3.16 and napi-derive 3.7. `EntityIndexBuilder` calls made while `finishAsync` is pending keep reporting that the builder was consumed.

- [#282](https://github.com/stella/fuzzy-search/pull/282) [`4a60854`](https://github.com/stella/fuzzy-search/commit/4a60854f2c72db542e1985e8a6d4198467d1fef7) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Align the WebAssembly loaders and native build tools on emnapi 2.0.0-beta.6 and the N-API WebAssembly runtime 1.3.0.

- [#257](https://github.com/stella/fuzzy-search/pull/257) [`ea14a5d`](https://github.com/stella/fuzzy-search/commit/ea14a5df39e4a6df2f49ea7afbde2e3b4e5ebfac) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Build native and WebAssembly packages with Rust 1.100.0.

- [#258](https://github.com/stella/fuzzy-search/pull/258) [`58d5d55`](https://github.com/stella/fuzzy-search/commit/58d5d5504a9cc9779d4e9618bc0ee12730715c2f) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Raise the Rust core crate's minimum supported Rust version to 1.100 and reject unused Cargo dependencies at build time.

- [#283](https://github.com/stella/fuzzy-search/pull/283) [`0eed0d2`](https://github.com/stella/fuzzy-search/commit/0eed0d22a2ae81d03ed00d1f430d5ee8182c63c9) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Stop fuzzy presence checks at the first verified match without buffering candidate ends or ranking the remaining matches.

## 1.4.2

### Patch Changes

- [#238](https://github.com/stella/fuzzy-search/pull/238) [`d104b9f`](https://github.com/stella/fuzzy-search/commit/d104b9f7ed54386a9641117ce8122e759d2b1f8c) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Move the WebAssembly binding to the emnapi 2 runtime (2.0.0-beta.2, a prerelease) with napi-build 2.6.0, which finds the WASI reactor startup object through `rustc --print sysroot`. The WebAssembly packages now depend on `@emnapi/core` and `@emnapi/runtime` 2.0.0-beta.2 and pin `@napi-rs/wasm-runtime` to 1.2.6, whose async-work and thread-safe-function plugins read the emnapi 2 module context in worker threads. The generated Node and browser loaders are regenerated for emnapi 2: the bundled async-work and thread-safe-function plugins receive the emnapi 2 module context, cleanup polling rejects instead of hanging when scheduling throws, and browser workers keep static `{ type: "module" }` options so bundlers such as Vite can resolve them.

## 1.4.1

### Patch Changes

- [#226](https://github.com/stella/fuzzy-search/pull/226) [`e14cd9e`](https://github.com/stella/fuzzy-search/commit/e14cd9e66d0d85bae2c006a965c852572020d353) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Update the native bindings and WebAssembly runtime dependencies, including managed array lifetime and environment teardown fixes.

- [#230](https://github.com/stella/fuzzy-search/pull/230) [`17b8660`](https://github.com/stella/fuzzy-search/commit/17b8660e78bbbd259f39f74542712b1e810fb2c2) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Build native and WebAssembly packages with Rust 1.99.1, including its FFI bool miscompilation fix, and update build tooling to Node 26.12.1.

## 1.4.0

### Minor Changes

- [#210](https://github.com/stella/fuzzy-search/pull/210) [`cf85802`](https://github.com/stella/fuzzy-search/commit/cf8580282761f92b985c80cbf2e572b5674de2f8) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Speed up entity vocabulary traversal with a bit-parallel optimal string alignment step for query units up to 64 characters.

- [#189](https://github.com/stella/fuzzy-search/pull/189) [`f709b32`](https://github.com/stella/fuzzy-search/commit/f709b3287cc6b960168878bc8d64bc00c43bf280) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Reduce EntityIndex retained native memory with bit-packed posting ids, shared posting payloads, and flat forward arrays that share position weights and join layouts. Each form preserves its complete position weight and minimum-weight sequence; identical sequences share storage. Version 1 payloads remain readable; new payloads use version 2.

### Patch Changes

- [#209](https://github.com/stella/fuzzy-search/pull/209) [`29c57d5`](https://github.com/stella/fuzzy-search/commit/29c57d58ea99cfc00326ae1c54f67ab0976bfbb5) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Speed up entity searches for long tokens by keeping the common narrow edit-distance rows inline and storing their bounded values compactly during vocabulary traversal. Search results and deterministic work accounting are unchanged.

## 1.3.0

### Minor Changes

- [#187](https://github.com/stella/fuzzy-search/pull/187) [`85dbccd`](https://github.com/stella/fuzzy-search/commit/85dbccde72f5a9f2a293f3ef36387db66edb9635) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Tighten EntityIndex threshold retrieval for dense common-token indexes by deduplicating remaining query coverage across spelling forms and joined units, retiring exhausted posting cursors, and bounding candidate lookup cost independently of fuzzy vocabulary match counts.

### Patch Changes

- [#184](https://github.com/stella/fuzzy-search/pull/184) [`0ae2fd0`](https://github.com/stella/fuzzy-search/commit/0ae2fd035bf0db3e7c8b2bd4d842c9f815c8eb0b) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Preserve the concrete callable Vite configuration hook in generated types.

## 1.2.0

### Minor Changes

- [#175](https://github.com/stella/fuzzy-search/pull/175) [`2cbe621`](https://github.com/stella/fuzzy-search/commit/2cbe621de4b57bf663346c3f0a77feb34f5c44f1) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Add entity candidate indexing with a Unicode OSA lexicon, impact-ordered threshold retrieval, deterministic work accounting, versioned serialization, and shared native/WASM bindings with asynchronous construction.

  Support caller-mapped joins after position deduplication, including reordered and repeated positions.

### Patch Changes

- [#165](https://github.com/stella/fuzzy-search/pull/165) [`d1b1f23`](https://github.com/stella/fuzzy-search/commit/d1b1f2340a68ae854782da7ad464280d96002b7a) Thanks [@jan-kubica](https://github.com/jan-kubica)! - License the packages under Apache-2.0 and update the published license metadata.

## 1.1.5

### Patch Changes

- [#155](https://github.com/stella/fuzzy-search/pull/155) [`bd7f484`](https://github.com/stella/fuzzy-search/commit/bd7f484cafc4d8148ecc30006a17099fccf4ff0c) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Load the native binding with a static import so bundlers that compile to a single executable include it.

- [#146](https://github.com/stella/fuzzy-search/pull/146) [`3418ed3`](https://github.com/stella/fuzzy-search/commit/3418ed3d44488968cdb47acbf1414a8c6b12466f) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Keep whole-word matches that overlap a closer non-whole-word candidate.

## 1.1.4

### Patch Changes

- [#106](https://github.com/stella/fuzzy-search/pull/106) [`e5230d9`](https://github.com/stella/fuzzy-search/commit/e5230d99861ad3334c4cb2aa7f3201fe47253ed7) Thanks [@jan-kubica](https://github.com/jan-kubica)! - Refresh dependencies and expose a compile-time checked Rust options builder.

## 1.1.2

### Features

- Windows support: publish the
  `@stll/fuzzy-search-win32-x64-msvc` native binding
  (x86_64). The loader already resolved it; the
  package now exists on the registry.

## 1.1.0

### Features

- `FuzzyMatch.score`: normalized similarity in
  `[0, 1]`, computed as `1 - distance / pattern.length`
  and clamped at 0. Always populated.
- `Options.minScore`: drop matches whose score is
  below the threshold (inclusive comparison).
  Applies to `findIter` only.
- `Options.kBest`: return only the top `k` matches
  across the entire haystack, ranked by score
  descending (ties broken by `start`, then pattern
  index). Applies to `findIter` only.

`replaceAll` is unchanged: every distance-qualified
match is still replaced. The new options apply on
the JS side only; the native Rust binding is
unaffected.

## 0.1.0 (2026-03-22)

### Features

- NAPI-RS bindings for Myers' bit-parallel fuzzy matching
- Levenshtein distance computation
- Fuzzy search with configurable max distance
- Batch matching across multiple patterns
- Case-insensitive matching support
- Unicode-aware string comparison
