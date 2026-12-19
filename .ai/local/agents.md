## Linting

Use `bun run lint` for native lint and type checking, and `bun fmt` for formatting.
Use `bun lint --no-script --doctor` to audit native coverage. Suppressions must
name a rule and a reason (`// oxlint-disable-next-line <rule> -- <reason>`).

## Repository Specifics

`@stll/fuzzy-search` is a Node/Bun package backed by a Rust Myers approximate substring engine, with native and WASM package outputs.

### Commands

- `bun install`
- `bun run lint`
- `bun run typecheck` (`bun check -i --no-pretty --all --project=tsconfig.json`)
- `bun test`
- `bun run test:props`
- `bun run test:runtime:bun`
- `bun run test:runtime:node`
- `bun run build:js`
- `bun run version:check`

### Native Package Rules

- Keep approximate-match semantics, offsets, returned match text, and replace-safe spans consistent across native, WASM, Bun, and Node runtimes.
- Use property tests for edit-distance boundaries and regression tests for Unicode and overlapping-match behavior.
- Avoid changing package artifact layout unless release packaging is the target.

### Releases

- Every pull request that changes published runtime code must add a Changesets entry; use `bun run changeset --empty` for an intentional no-release change.
- Changesets owns `CHANGELOG.md` and the version PR. The version command synchronizes `VERSION`, every npm package, Cargo manifests and lock metadata, and the generated native loader guard.
- Keep `.github/workflows/release.yml` as the trusted-publishing caller. Do not add another changelog generator or publish from the Changesets workflow.

### TypeScript Tooling

Use `bun run typecheck` for type checking. Editors keep the TypeScript language service because Bun has no language server. Bun builds ESM and declarations together. Preserve the external NAPI loader and browser fetch guard.
