## [2.8.0](https://github.com/GMOD/generic-filehandle2/compare/v2.7.4...v2.8.0) (2026-12-28)

### Bug Fixes

- ReadFile reports onProgress when it decodes text, and progress accepts a body with no getReader ([7af7fd9](https://github.com/GMOD/generic-filehandle2/commit/7af7fd92cd0345bf9c79443a4527d89bb2641166))

### Documentation

- Restructure the README and document ignored options, wrong ranges and replaced files ([52584cf](https://github.com/GMOD/generic-filehandle2/commit/52584cf3aa8eac9dc5b43e172c131ef7f93c260b))

### Features

- A fetch passed to read() or readFile() is a type error, since it was ignored ([fec0299](https://github.com/GMOD/generic-filehandle2/commit/fec02992900dfb7dae95d0ae85a8ce564ff3a361))

## [2.7.4](https://github.com/GMOD/generic-filehandle2/compare/v2.7.3...v2.7.4) (2026-12-26)

### Bug Fixes

- A LocalFile fdIdleTimeoutMs past 2^31-1 is no longer a 1ms timeout ([16d5d24](https://github.com/GMOD/generic-filehandle2/commit/16d5d2411e25b57bd7bf81e7d01fb93ee319e6f1))
- ReadFile() refuses an unsupported encoding before making the request ([28565be](https://github.com/GMOD/generic-filehandle2/commit/28565be1266a97594a3932e6786ab75c93de7915))
- RemoteFile rejects a 206 for a range other than the one it asked for ([22eb2f6](https://github.com/GMOD/generic-filehandle2/commit/22eb2f671dfd1fdd04ddef3cb427a2f20e236476))

### Documentation

- Npm trust needs --allow-publish and npm 11.15 ([715ba12](https://github.com/GMOD/generic-filehandle2/commit/715ba12db4447ce60cf4f57eec014415f7b5d073))

### Reverts

- FdIdleTimeoutMs is passed to setTimeout as given ([a54b9ad](https://github.com/GMOD/generic-filehandle2/commit/a54b9adc8217f8b9e0b3d38766a52ab615627780))

## [2.7.3](https://github.com/GMOD/generic-filehandle2/compare/v2.7.2...v2.7.3) (2026-12-11)

### Bug Fixes

- BlobFile rejects an invalid length or position (#13) ([bc2604f](https://github.com/GMOD/generic-filehandle2/commit/bc2604fde58f848010dbb304b463b2853a513674))
- LocalFile rejects an invalid length or position, like the others ([d13e84e](https://github.com/GMOD/generic-filehandle2/commit/d13e84e5f905e5ac3e114a60d00e36b97a8ec0c1))
- LocalFile survives staggered failures on a stale descriptor, and returns plain Uint8Arrays ([44ff7a7](https://github.com/GMOD/generic-filehandle2/commit/44ff7a75ddd7dbd76997dd7a5807f7e321e39f9a))
- RemoteFile names a Request's URL in a network error and looks up global fetch per call ([b076425](https://github.com/GMOD/generic-filehandle2/commit/b076425a76a5816170f8d3b1832d08bac2757ca8))
- Browser LocalFile stub's close() resolves, as the real one does ([dcb7f03](https://github.com/GMOD/generic-filehandle2/commit/dcb7f03bb96df04b5bd07041f44faec945897a1c))

### Documentation

- Split long paragraphs, drop writing tropes, and point the README's publishing section at CONTRIBUTING.md ([12eb4f0](https://github.com/GMOD/generic-filehandle2/commit/12eb4f02cfd88aaf9d98895df5f87d2d2cff27e3))

### Refactoring

- Delete code comments the docs and tests now cover, keeping one-line JSDoc on the public API ([7b64330](https://github.com/GMOD/generic-filehandle2/commit/7b64330690ffebebd76b727d4b4ea27979838b74))

### Tests

- RemoteFile runs the shared invalid byte range table ([fd7a267](https://github.com/GMOD/generic-filehandle2/commit/fd7a267cddb087436607ecfaa652fb44f66c9fb6))

## [2.7.2](https://github.com/GMOD/generic-filehandle2/compare/v2.7.1...v2.7.2) (2026-12-10)

### Refactoring

- Drop every typecast in src and tests ([76ba855](https://github.com/GMOD/generic-filehandle2/commit/76ba855265f583361b2e24ea44be5a5cd2b1a441))

## [2.7.1](https://github.com/GMOD/generic-filehandle2/compare/v2.7.0...v2.7.1) (2026-12-06)

### Bug Fixes

- A network failure reads "Network error fetching <url>" ([70d11ae](https://github.com/GMOD/generic-filehandle2/commit/70d11aedab0570c005a31352d4cab181c04bc209))

## [2.7.0](https://github.com/GMOD/generic-filehandle2/compare/v2.6.0...v2.7.0) (2026-12-04)

### Features

- RemoteFile revalidates with the server by default (cache: 'no-cache') ([ee366dd](https://github.com/GMOD/generic-filehandle2/commit/ee366ddccbd674f4fd139cc8e0705ccc1d7711f0))

## [2.6.0](https://github.com/GMOD/generic-filehandle2/compare/v2.5.1...v2.6.0) (2026-12-04)

### Bug Fixes

- A range request answered with the whole file is asked again past the browser cache ([a8a7a75](https://github.com/GMOD/generic-filehandle2/commit/a8a7a75288e1cd1f7f7487fef453ea7918d51829))

### Chores

- Drop persisted checkout credentials and the publish job's cache ([aee622f](https://github.com/GMOD/generic-filehandle2/commit/aee622f13c3e81ed9624c1dd91b4d443972793f6))

### Documentation

- Trusted publishing adds provenance without a --provenance flag ([a83de55](https://github.com/GMOD/generic-filehandle2/commit/a83de55868404dc3b42785d54d624831b69a69e0))

### Other Changes

- Rewrite AI-writing tropes in CLAUDE.md, README and docs ([8923e91](https://github.com/GMOD/generic-filehandle2/commit/8923e91c45000744f68a6c76b933848f068752e5))
- Restore claims changed by the tropes rewrite ([8f0995e](https://github.com/GMOD/generic-filehandle2/commit/8f0995e11e38b57e14e2a04ef09b547dd08c5f85))
- Fold short verdict sentences into their neighbours ([725d436](https://github.com/GMOD/generic-filehandle2/commit/725d4360a20028471c8d1df03c23834b4491b5e9))
- Restore wording the tropes rewrite changed without a trope ([a764c3c](https://github.com/GMOD/generic-filehandle2/commit/a764c3c2ae37c5509eccc8f1d6abb92b52c361a4))
- Trim README and docs wordiness ([85789c7](https://github.com/GMOD/generic-filehandle2/commit/85789c76847381b2a3ca46b880c471d8ed283f03))
- Bump deps, drop unused dev deps and stale ignores ([992e910](https://github.com/GMOD/generic-filehandle2/commit/992e91077a3fa8994264eab5d8a2e8ebef18321e))
- Trim CLAUDE.md to what an agent gets wrong silently ([403f1c0](https://github.com/GMOD/generic-filehandle2/commit/403f1c07e1963e6d7f24cdd1eff98025d06b1d12))
- Delete CLAUDE.md files whose content the tree already shows ([cb49ee8](https://github.com/GMOD/generic-filehandle2/commit/cb49ee82f532ffcf92b8fa557e77fb9877aca021))

## [2.5.1](https://github.com/GMOD/generic-filehandle2/compare/v2.5.0...v2.5.1) (2026-10-11)

### Tests

- Fail when docs/api.md misses a public member or export ([b1182a8](https://github.com/GMOD/generic-filehandle2/commit/b1182a8ef88c0940e6b5b7973fea473ea29fae44))

## [2.5.0](https://github.com/GMOD/generic-filehandle2/compare/v2.4.0...v2.5.0) (2026-10-01)

### Bug Fixes

- Only a network failure gains the URL; aborts and custom fetch errors pass through ([6fc185d](https://github.com/GMOD/generic-filehandle2/commit/6fc185d58ed2b241be852b142f70a6a1ac4220d9))
- Cancel every unread response body; a body without cancel() no longer masks the status ([6d5f72c](https://github.com/GMOD/generic-filehandle2/commit/6d5f72c56bfc660e98358c2ea079acf7acda38bd))

### Documentation

- Fix agency, contrastive framing, and cold-start openings in prose ([466981a](https://github.com/GMOD/generic-filehandle2/commit/466981ab881bfab956ac1c018b9694261581510a))

### Features

- ReadFileBody, the seam that brackets a whole-file body ([10ed12a](https://github.com/GMOD/generic-filehandle2/commit/10ed12a1e0f330eef1b2e1e2cea54306c363d720))

## [2.4.0](https://github.com/GMOD/generic-filehandle2/compare/v2.3.1...v2.4.0) (2026-08-23)

### Bug Fixes

- Accept 'utf-8', and close a descriptor opened during close() ([d673a5c](https://github.com/GMOD/generic-filehandle2/commit/d673a5ca43455ba065ef5dde8b4fe0c1bd072c5e))
- Give the browser LocalFile stub the real signatures ([d5a9413](https://github.com/GMOD/generic-filehandle2/commit/d5a9413d903a8a77607044bdcd015813ec31a753))
- Report progress for a Response from another implementation ([61d8a1e](https://github.com/GMOD/generic-filehandle2/commit/61d8a1e3934923b24b78c2cfae018cbdeced886f))

### Chores

- Keep agent worktrees out of the toolchain's way ([4fb3884](https://github.com/GMOD/generic-filehandle2/commit/4fb3884cb48386e82464f29a163f551dcdf9e59f))

### Documentation

- Correct the release command in CONTRIBUTING, and its voice ([f5cf79c](https://github.com/GMOD/generic-filehandle2/commit/f5cf79cd26076eb2767d70ed452f9c8db6bebf75))
- Add docs/ covering the read path, the descriptor policy, and the browser split ([084a4c9](https://github.com/GMOD/generic-filehandle2/commit/084a4c9e95e6ac224ea4a06ff5b1c518080829e1))
- Consolidate docs/ and cut the duplication ([32b0f6e](https://github.com/GMOD/generic-filehandle2/commit/32b0f6ead39d8728bdf99a446eff9feb39a806b9))
- Point at @gmod/range-cache-filehandle, and tighten further ([14e6bcb](https://github.com/GMOD/generic-filehandle2/commit/14e6bcb67e238cd714910e0dd16caf208edeb6cd))
- Write the docs out in full sentences, and thin the README ([59eb6af](https://github.com/GMOD/generic-filehandle2/commit/59eb6af80537c6b4461cd1acbecde42049d95b39))
- Fold the browser split into local-files.md, and cut the padding ([3b7f06d](https://github.com/GMOD/generic-filehandle2/commit/3b7f06d7f22a0a6aa475f7e9fa01f6f1d840a6fa))

### Features

- A filehandle says where its bytes come from ([c28df5c](https://github.com/GMOD/generic-filehandle2/commit/c28df5ccbcbade91b25789275a412a2f45c5bd6f))

### Tests

- Check the packed artifact, including the browser condition ([b0e8248](https://github.com/GMOD/generic-filehandle2/commit/b0e82488ee022f2d723c9b0395a3fb41066b6506))

## [2.3.1](https://github.com/GMOD/generic-filehandle2/compare/v2.3.0...v2.3.1) (2026-08-11)

### Bug Fixes

- Guard unref, which a DOM setTimeout does not have ([ff2c64d](https://github.com/GMOD/generic-filehandle2/commit/ff2c64d2a8dc37032fb2eac500afbd23c8c138fa))

### Chores

- Render only the commit subject, and link the commit ([4bb973f](https://github.com/GMOD/generic-filehandle2/commit/4bb973fd3a1d810ab4db2dc442c48f3eda03e9d6))
- Create a GitHub release for each published tag ([4d6bd66](https://github.com/GMOD/generic-filehandle2/commit/4d6bd6636c7296b28cfca2179e3648bf52a1922f))
- Enforce type strippability in tsconfig ([05026e1](https://github.com/GMOD/generic-filehandle2/commit/05026e132df7e86cd8c9b91fd860918caec4c158))

## [2.3.0](https://github.com/GMOD/generic-filehandle2/compare/v2.2.3...v2.3.0) (2026-08-11)

### Features

- Byte-level read seam, and make local files first class (#12)

## [2.2.3](https://github.com/GMOD/generic-filehandle2/compare/v2.2.2...v2.2.3) (2026-08-10)

### Chores

- Let npm publish stop auto-correcting repository.url
- Exempt our own packages from the release quarantine
- Bump codecov-action to v7 and pnpm/action-setup to v6.0.10
- Run the test suite as `pnpm test --run`
- Gate preversion on format:check, as CI does
- Gate preversion on typecheck too, as CI does
- Converge package.json on the shape its siblings use

### Other Changes

- Revert "chore: converge package.json" — the CHANGELOG prettier step ([d91ccd0](https://github.com/GMOD/generic-filehandle2/commit/d91ccd0c9623a381661b4ea85974889d6b4f075a))

## [2.2.2](https://github.com/GMOD/generic-filehandle2/compare/v2.2.1...v2.2.2) (2026-08-06)

### Bug Fixes

- Correct RemoteFile request building, buffer retention, and stat caching

### Chores

- Share one eslint-plugin-unicorn opt-out list across the repos
- Turn off unicorn/prefer-early-return across the repos
- Replace standard-changelog with git-cliff for changelog generation
- Drop eslint-plugin-unicorn
- Type-check the tests and enforce prettier, as @gmod/bam does

### Documentation

- Backfill CHANGELOG.md from git history
- Mark breaking changes in the generated changelog

# Changelog

This changelog was backfilled from git history in 2026-08; entries for
older versions are reconstructed from diffs rather than contemporaneous
notes, since many commit messages at the time didn't capture the
user-facing change.

## v2.2.1 (2026-07-25)

- Pin `packageManager` to `pnpm@11.15.1` and add `sideEffects: false` for better tree-shaking by bundlers.
- Ban TypeScript parameter properties via a new lint rule, keeping output type-strippable by tools like esbuild.
- CI: pin all GitHub Actions to commit SHA, derive pnpm version from `packageManager`, move to Node 24.
- Set pnpm `minimumReleaseAge` to 3 days to avoid installing just-published dependency versions.

## v2.2.0 (2026-06-17)

- Add opt-in download-progress reporting: `onProgress?: (bytesReceived: number, total?: number) => void` on `FilehandleOptions`, used by `RemoteFile.read`/`readFile`.
- Stream the response body into a pre-sized buffer (from Content-Length) and tick the callback (throttled to 50ms) as chunks arrive; falls back to a one-shot read when length is unknown.
- Export the `ProgressCallback` type from the package index.

## v2.1.10 (2026-05-27)

- Fix `RemoteFile.read` to translate HTTP 416 (Range Not Satisfiable) into an empty `Uint8Array` return instead of throwing, so callers can detect EOF via a short/empty read.

## v2.1.9 (2026-05-18)

- Internal: rename the merged CI workflow file back to `publish.yml` so npm OIDC trusted publishing recognizes it.

## v2.1.8 (2026-05-18)

- Refactor `RemoteFile`: extract a `buildRequest()` helper that merges base/overrides/per-call headers, removing duplication between `read()` and `readFile()`.
- Extract shared `toBytes()` into `src/util.ts`, used by `RemoteFile` and `BlobFile`.
- Dedupe the `readFile` TypeScript overloads across `GenericFilehandle`, `LocalFile`, `RemoteFile`, and `BlobFile`.
- `RemoteFile.read` now records `_stat.size` from the response body when the server ignores the range request and returns a full 200.
- Fix `BlobFile.read`'s zero-length check (`length === 0` instead of `!length`) to avoid treating `NaN` as zero-length.
- CI: merge the publish workflow into the push workflow, gated on the test job.

## v2.1.7 (2026-05-01)

- Document why the `browser` export condition must not be removed (moved from README into CLAUDE.md). No functional change.

## v2.1.6 (2026-05-01)

- Fix: restore the `browser` export condition in package.json, accidentally dropped by the v2.1.5 package.json cleanup. This had broken Vite browser builds with `"open" is not exported by "__vite-browser-external"`.

## v2.1.5 (2026-04-27)

- Fix `stat()` to degrade gracefully instead of throwing when Content-Range can't be read (e.g. blocked by CORS): returns `{ size: 0 }` instead.
- Replace `eslint-plugin-import` with `eslint-plugin-import-x`; enable `noUncheckedIndexedAccess` in tsconfig.
- Simplify package.json/tsconfig/build scripts; remove unused dependencies. This inadvertently dropped the `browser` export condition, fixed next release.
- Rewrite README to be more concise; document npm trusted-publishing setup.

## v2.1.4 (2026-03-27)

- CI: use Node 24 for the publish workflow (npm 11 is required for OIDC trusted publishing).

## v2.1.3 (2026-03-27)

- Fix trusted publishing by no longer injecting `GITHUB_TOKEN` as `NODE_AUTH_TOKEN` in the publish workflow.
- Add CONTRIBUTING.md documenting the dev workflow and npm trusted-publishing steps.

## v2.1.2 (2026-03-27)

- Fix npm trusted publishing and the package.json `repository` field (needed the object form for provenance validation).

## v2.1.1 (2026-03-27)

- Add a GitHub Actions `publish.yml` workflow for trusted (OIDC) npm publishing on version tags.

## v2.1.0 (2026-03-27)

- Migrate build tooling from yarn to pnpm; update CI to Node 22.
- Upgrade TypeScript to v6, switch `moduleResolution` to `nodenext`, enable `skipLibCheck: false`.
- Define `BufferEncoding` locally instead of relying on `@types/node`, so consumers no longer need it as a dependency.
- **Breaking:** `RemoteFile` now accepts headers via `opts.headers` directly (merged as `baseHeaders`), separate from `opts.overrides` — previously auth headers had to go through `overrides.headers`.
- Replace remaining `any` types with concrete types; remove the `Stats` index-signature escape hatch.
- Add a `TypeError` guard in `RemoteFile.read()` for `NaN` length/position.
- **Breaking:** `LocalFile` constructor no longer accepts an unused `opts` parameter.
- Strengthen ESLint config: `consistent-type-imports`, `no-explicit-any`, `eqeqeq`, `import/extensions`.

## v2.0.18 (2025-12-28)

- Fix `GenericFilehandle.readFile`'s conditional overload return type, which had the encoding/Uint8Array branches backwards.
- `RemoteFile.readFile` now checks `!res.ok` instead of `res.status !== 200`, correctly accepting other 2xx statuses.
- Consolidate duplicated error-wrapping in `RemoteFile.fetch` into a `wrapError` helper.

## v2.0.17 (2025-12-28)

- Fix `LocalFile.read()` to swallow errors from closing the file descriptor in its `finally` block (e.g. EBADF on network filesystems like Samba), instead of letting a close failure mask the real read result.

## v2.0.16 (2025-12-11)

- `LocalFile.read(0, ...)` and `RemoteFile.read(0, ...)` now return an empty `Uint8Array` immediately instead of issuing a real read/range request, avoiding a degenerate-range edge case.

## v2.0.15 (2025-12-11)

- Fix an off-by-one bug in `RemoteFile.read`'s Range header: it requested one extra byte (`position + length` instead of `position + length - 1`).
- Fix header precedence in `RemoteFile`: per-call `headers`/`overrides.headers` now correctly take priority over the constructor's `baseOverrides.headers`.
- Use `Response.bytes()`/`Blob.bytes()` when available, falling back to `arrayBuffer()`.
- `BlobFile` no longer caches `blob.size` at construction; `stat()` reads it live, fixing stale sizes if the blob is reused.

## v2.0.14 (2025-09-10)

- No functional change — dependency lockfile refresh only.

## v2.0.13 (2025-09-08)

- Fix potential EBADF errors: `LocalFile.read()` now closes the file descriptor in a `finally` block so it's always closed even if the read throws.

## v2.0.12 (2025-06-10)

- Add a browser-specific bundle (`src/browser.ts`) that excludes `LocalFile`'s Node-only `fs/promises` import, exporting a stub that throws `unimplemented`.
- Wire it up via the package.json `browser` export condition — the origin of the condition documented as load-bearing in this repo's CLAUDE.md.

## v2.0.11 (2025-06-10)

- Switch to the `browser` export condition instead of the `browser` field's `false`-mapping trick, to more reliably exclude `LocalFile` from browser bundles.

## v2.0.10 (2025-06-07)

- No functional change — package.json `exports` field reformatted back to the nested `import`/`require` object form.

## v2.0.9 (2025-06-07)

- Revert the "Pure ESM" experiment from v2.0.8: restore dual `module`/`main` fields instead of a single ESM-only `exports` field.

## v2.0.8 (2025-06-07)

- Attempt a "Pure ESM" package.json shape (single `exports` string plus `main`/`module` fields); drop the `node-fetch` devDependency. Reverted the next release.

## v2.0.7 (2025-05-26)

- Revert the browser-exclusion mechanism added two releases prior: remove `src/mockLocalFile.ts` and its `browser` package.json mappings.

## v2.0.6 (2025-05-25)

- Second attempt at the package.json export shape: restore `type: module` with nested `exports.import`/`exports.require`, and restore `browser` field mappings for `fs`/`fs/promises` to `false`.

## v2.0.5 (2025-05-25)

- Revert the download-progress feature added in v2.0.4: remove `statusCallback`, `getProgressDisplayStr`/`toLocale`, and the streaming-read logic from `RemoteFile.readFile`.
- Revert package.json back to the non-ESM shape; restore the `node-fetch` devDependency.

## v2.0.4 (2025-05-25)

- Add opt-in download-progress reporting: `statusCallback?: (arg: string) => void` on `FilehandleOptions`; `RemoteFile.readFile()` streams the response and reports "Downloading X/Y Mb" as chunks arrive. Reverted the next release.
- Switch package.json to `type: module` with a single-entry `exports` shape.
- Add `src/mockLocalFile.ts`, a stub `LocalFile` for browser builds via the package.json `browser` field — an early attempt at browser/Node splitting, later replaced by `src/browser.ts` in v2.0.12.

## v2.0.3 (2025-05-13)

- Revert package.json to the simple `main`/`module` dual-field shape, dropping the `type: module` + nested `exports` introduced in v2.0.0 — the first of several rounds of back-and-forth over the correct ESM/CJS shape that continues through v2.0.12.

## v2.0.2 (2025-05-13)

- Add a `postbuild:es5` script that writes `dist/package.json` with `{"type": "commonjs"}`, so the CJS build directory is correctly marked despite the package root being `type: module`.
- Fix the Build Status badge branch reference from `master` to `main`.

## v2.0.1 (2025-04-30)

- No behavioral change — `src/index.ts` re-export paths updated to explicit `.ts` extensions, consistent with the new TS config from v2.0.0.

## v2.0.0 (2025-04-30)

- **Breaking:** add a pure-ESM build alongside CJS. package.json gains `type: "module"`, `types`, and a structured `exports` map; tsconfig enables source imports with explicit `.ts` extensions that get rewritten per output format.
- Convert type-only imports to `import type` throughout.
- Add `eslint-plugin-import` with enforced import ordering.

## v1.0.0 (2024-12-12)

- Remove the unused `src/declare.d.ts` ambient module declaration.
- Simplify `LocalFile.read()`'s constructor/method signatures.
- First stable release; no behavioral changes from v0.0.2, mostly signature/type cleanup.

## v0.0.2 (2024-12-12)

- Fix a read-correctness bug in `RemoteFile`: `read()` now slices the fetched buffer to the requested `length` before returning, instead of returning the full fetched buffer, which could over-read when the server returned more data than requested.
- Export the `GenericFilehandle` type from `src/index.ts` (previously only the concrete classes were exported).
- Remove the unused Babel-based `watch` script.

## v0.0.1 (2024-12-11)

- Initial release. Provides `LocalFile`, `RemoteFile`, and `BlobFile` classes implementing a uniform `GenericFilehandle` interface (`read`, `readFile`, `stat`, `close`) for accessing binary data from local files, remote HTTP resources, and browser `Blob` objects — a modernized, Buffer-free alternative to the original `generic-filehandle` package.
