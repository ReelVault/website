# ReelVault Website

SPA: React 19 + Vite 8 + TanStack Router/Query/Form, Tailwind v4, shadcn. Bun only
(`bun run`, never npm/yarn). React Compiler is active: no manual `useMemo`/
`useCallback`/`memo`.

## Skills

ALWAYS load and follow the `karpathy-guidelines` skill before starting; if it is
not installed, ask the operator. Do not hardcode a local filesystem path here.

## Commands (run from this repo root)

```sh
bun run dev            # vite dev
bun run build          # generate-routes + i18n compile + vite build → dist/
bun run format         # bun fmt (formatting only; scope it: bun fmt <files>)
bun run lint           # bun lint --fix + bun fmt (writes)
bun run lint:ci        # bun lint + bun fmt --check  (read-only, whole repo)
bun fmt <files>                     # scoped format
bun lint --no-script <files>         # scoped lint
bun run check-types    # generate-routes + i18n + bun check (REGENERATES src/paraglide + route tree — see tiers)
bun run deadcode       # knip-bun
bun run test           # full suite via memory guard (--isolate); accepts a file: bun run test tests/<file>.test.ts
bunx react-doctor@0.9.23 --scope changed --blocking warning   # changed React files only
```

## Verification — proportional to the diff

Classify **your** changes (`git status --porcelain`); unrelated WIP is not yours
to format, fix or test around. A check earns its run by being able to fail
because of _this_ diff.

| Tier        | Diff                                                                                                                                                                           | Run                                                                                                                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 Docs only | `*.md`, TODO, README, CHANGELOG, comments                                                                                                                                      | Nothing. No test/lint/types/deadcode/react-doctor/build/format. Verify any link/path/command name you touched exists. (CHANGELOG wording rules below still apply.)                                                                  |
| 1 Isolated  | one non-React util/test file, or a single test file                                                                                                                            | `bun run test <tests/<file>.test.ts>` (the affected file; `rg` its subject under `tests/` to find it) + `bun fmt <changed>` + `bun lint --no-script <changed>`                                                                      |
| 2 Behavior  | one page/component/hook/feature area                                                                                                                                           | Tier 1 for that area + `bun run check-types` if you touched shared types, query keys, route search params or i18n keys + React Doctor scoped (below) if `.tsx`/hooks changed + `bun run i18n:unused` only if you removed UI strings |
| 3 Shared    | deps/lockfile, `vite.config.ts`, `bunfig.toml`/`.oxlintrc.json`/`tsconfig.json`, `src/client/hooks` or query-key factories, shared `ui/`, routing tree, SDK bump, player store | Full gate: scoped format on changed files, `bun run lint:ci`, `bun run check-types`, `bun run deadcode`, `bun run test`, `bun run build`, full React Doctor (below).                                                                |

Rules:

- During development run the narrowest check that can fail; widen once at the
  end. An edit invalidates earlier results **for its scope only** — "any edit
  invalidates everything" is retired.
- Format/fix is always scoped (`bun fmt <changed files>`). A
  whole-repo `bun run format`/`bun run lint` on a dirty tree rewrites other
  people's WIP; only Tier 3 on a tree whose unrelated changes you understand.
- `check-types` **regenerates** `src/paraglide/` and the route tree. Run it when
  routes, messages (`messages/*.json`) or types changed — not for a component
  style tweak, and check `git status` after: regenerated churn you did not cause
  is reported, not committed blindly.
- `bun run build` only for Tier 3, or when you touched routing, code-splitting,
  deps or i18n generation. A text/style change does not need a production build.
- `bun run deadcode` (knip) only when you added/removed/renamed exports or
  files. Deleting code: first `rg` the name across `src/` + `tests/` — knip
  misses object properties.
- lefthook (pre-commit scoped biome/oxlint/react-doctor, pre-push full) and CI
  are the backstop; do not duplicate the push gate after every edit.
- Pre-existing failure: prove it (failing files outside your diff; your scoped
  checks green) and report. Never suppress, skip or loosen anything to get green.
- Report tier + commands actually run + outcome each. "Tier 0 — nothing run, by
  design" is complete. Never run the full suite/react-doctor for a docs edit.

### React Doctor — scoped by default

Run it **only when the diff contains `.tsx` components or hooks** (`.hook.ts`,
hooks under `src/client/hooks/`), scoped to the change:

```sh
bunx react-doctor@0.9.23 --scope changed --blocking warning                        # vs HEAD
bunx react-doctor@0.9.23 --scope changed --blocking warning --include-untracked    # new files not yet committed
bunx react-doctor@0.9.23 <changed .tsx/.hook.ts files> --verbose                   # explicit files
```

- Changed React code must introduce **no new findings**. Fix at the root cause.
  Debug: `bunx react-doctor@0.9.23 why <file:line>`, `bunx react-doctor@0.9.23 rules explain <rule>`.
- The full 100/100 score (`bunx react-doctor@0.9.23 . --score`) is a Tier 3 /
  release gate. A lower full score is never committed silently: if a Tier 3 run
  surfaces pre-existing findings, report them with counts; fixing them is a
  separate, explicitly-approved task.
- lefthook pre-commit already runs `react-doctor@0.9.23 --staged --blocking warning` on
  `.tsx`; don't duplicate it with a full scan.

## Changelog (MANDATORY for behavior changes)

A behavior change updates `CHANGELOG.md` in the same task, under the current
unreleased version heading (`# vX.Y.Z` — the `package.json` version with no git
tag). Docs-only, refactor-only, test-only and formatting changes are **not**
logged. Sections: `### Features`, `### UI`, `### Fixes`, `### Performance`,
`### Performance benchmarks`, `### Additional measurements`. No `### Internal`.
English, no commit hashes, one section per type per version (merge, never
duplicate). Performance entries carry measured before/after numbers (bundle size
and chunk counts from `bun run build` → `dist/`, API request counts per view, or
react-doctor score), regressions included — never a bare "improved performance".
Keep only final before/after numbers, not intermediate development measurements.

Release boundary (check against git before every entry, never from memory):

- Last release tag: `git tag --list 'v*' --sort=-v:refname | head -1`; changes
  since: `git log --oneline <last-tag>..HEAD -- .`.
- `### Features` = what did not exist at the last tag (`git grep -l '<id>' <last-tag> -- src` → no hits = new).
  `### Fixes`/`### Performance` = only behavior that shipped in the last tag; a
  fix for code that is itself new in the unreleased version is dropped or folded
  into its Features entry.
- Pure refactors, version bumps and release-process changes are not logged.
  Released sections are not reworded except to correct a factual error (cite the
  git evidence). A version heading must match a tag or `package.json` version.

**Never log a fix or optimization for functionality added in the same
unreleased version** - fold it into that feature's entry or drop it. Write for a
reader who does not know the codebase: one outcome per entry, 1-2 short
sentences, result first; no root causes, benchmark-harness details or
intermediate measurements, and a performance entry keeps only its headline
Before → After numbers.

## Forbidden: silencing tools

Never suppress a problem instead of fixing it:

- Suppression comments: `// biome-ignore`, `// oxlint-disable`, `@ts-ignore`,
  `@ts-expect-error`, `@ts-nocheck`.
- Config weakening in `biome.jsonc`, `.oxlintrc.json`, `tsconfig.json`; new
  `ignores`/`ignorePatterns`/per-file `overrides` entries. Existing entries are
  legacy debt, not precedent.
- Dead-code hiding via `knip.json` ignores — delete the code.
- Test evasion: `test.skip`, `test.todo`, `.only`, loosened assertions, deleting
  a failing test. Bypassing hooks (`--no-verify`).

If a rule seems genuinely wrong, STOP and ask. When a type error appears, fix the
model, not the cast.

## Data-only UI

The server owns permissions, capabilities, state and actions; the website renders
them. See the `rv-frontend-data-only` skill.

- Authorization/navigation from the viewer provider (`/server`, `/setup`, `/announcement` + `/me`, `/me/permissions`, `/me/navigation`:
  `permissions`, `capabilities`, `navigation`). No `role === "admin"`
  checks outside the viewer, no local permission rules.
- Render server `state` and `actions` (`allowed`, `reason?`); disable/explain from
  those fields, not from a role or guess.
- Never fetch a full list to filter/sort/paginate in the browser. Send `page`,
  filters, `sortBy`, `fields`, `include`, facets to the server; use existing query
  hooks and key factories.
- Player decisions (`smartPlay`, `nextEpisode`, capabilities) come from the server;
  the client only drives the media element/HLS lifecycle.
- Need a fact the server doesn't send? Change the server contract — don't patch
  the component. (Cross-repo order: sdk → server → website.)

## UI & state

- shadcn only — never hand-build Modal/Dropdown/Tabs. Tailwind v4 + `tailwind-merge` + `clsx`.
- `@tanstack/react-query` for async state; `@tanstack/react-form` for forms
  (admin: metadata/settings/libraries); auth forms stay on FormData.
- Check `src/client/hooks/*` before writing `useQuery`/`useMutation` inline.

## React Query

- Keys only from factories in `src/client/utils/query-keys.ts`; never inline key
  arrays. One endpoint shape = one key (different `queryFn` payload → add a
  discriminant). No alias factories; delete unused entries.
- Invalidate specific keys, never a broad `*Keys.all` for a single-domain mutation.
  Never double-invalidate. Independent invalidations → `Promise.all`.
- After delete: `invalidate` + `removeQueries` for that entity's `byId`/`details`.
- Realtime events invalidate every affected key prefix (check real names in
  `query-keys.ts`, don't guess).
- No unconditional `refetchInterval` — gate on active state, stop when idle.
  Immutable data → `staleTime: Infinity`; a long `staleTime` needs a matching
  invalidation path.
- Every mutation needs `onError` → `toastError(msg, error, fallback)` from `src/utils/toast-utils.ts`.

## Reuse before writing

Never reimplement: `formatCountdown`, `formatDuration(Precise)`, `formatTimestamp`,
date formatters (`format-utils.ts`/`date-utils.ts`), `copyToClipboard`/
`useCopyToClipboard()`, `CopyIcon`, `toastError`, `useDebounce`,
`emptyPagination`, `safeUuid()` (`id-utils.ts`; never `crypto.randomUUID()` — undefined in insecure contexts),
`AppEmptyState`/`AppLoadingState`/`Spinner`, pagination components,
`translateError`/`translateByKey` (`translate-error.ts`), `getAppLocale`/
`setAppLocale` (`locale.ts`). Some formatters intentionally differ in edge-case
output across call sites — verify equivalence before merging.

## i18n (paraglide-js)

- All UI strings: `import { m } from "@/paraglide/messages"` → `m.snake_case_key(params)`.
  Lint blocks literal JSX text but NOT strings in toasts, `aria-label`, `placeholder`,
  `title` — use `m.*` there too.
- Keys: flat snake_case, English words only. Add every key to BOTH
  `messages/pl.json` and `messages/en.json` (1:1), in the same change.
- Server error codes → `translateByKey(code, params)`; thrown values →
  `translateError(err, fallback)`. Wire-name code families keep their names.
- Plurals = paraglide variant messages, not ICU `{x, plural}` and not ternaries.
- `src/paraglide/` is generated — never edit; `bun run i18n` compiles it. After
  removing UI, run `bun run i18n:unused`.

## Bundle, SDK & routing

- Heavy deps (`hls.js` etc.) → dynamic import at point of use. Routes via
  `lazyRouteComponent`; interaction-only components via `React.lazy` + `Suspense`.
- Never import value symbols from the `@reelvault/sdk` root barrel — use
  `@reelvault/sdk/client` (type-only imports fine). Import SDK contract types;
  don't hand-write duplicates; use SDK union types, not loose `string`.
- New dependency → check bundle impact (`bun run build`, `dist/index.html`).
  No unreferenced assets in `public/`.
- URL state: TanStack Router `validateSearch` + sync hand-rolled validators
  (`src/types/search-params.ts`; no zod — route modules are in the eager graph).
  No manual `window.location`/`history`.
- `Route.useSearch()` / `useSearch({ from })` and `useParams({ from: "/route/$id" })`
  — never `strict: false` + cast.
- After a backend/SDK contract change: build the SDK in `../sdk/` (`bun run build`),
  then refresh the local copy: `rm -rf node_modules/@reelvault/sdk && mkdir -p node_modules/@reelvault/sdk && cp -r ../sdk/dist node_modules/@reelvault/sdk/dist && cp ../sdk/package.json node_modules/@reelvault/sdk/package.json`.
  Publication/version bumps are human steps (see workspace `AGENTS.md`); report
  them as due, don't do them unasked.

## Player (`src/pages/player/`) — fragile zone

- Don't touch effect deps/async timing without deep analysis — current guards are
  intentional race protection.
- Playhead lives in an external store (`usePlayerTime` = `useSyncExternalStore`
  over `player-time-store.ts`); all writes go through `applyTime()` in
  `use-player-controller.hook.ts`. Never reintroduce `currentTime` React state/context.
- Don't casually move fast-changing state (time/buffered) between context slices.
  Preserve the `Hls` lifecycle (xhrSetup 403/404/410 reconnect policy).

## Testing

- Tests live next to their subject: `src/<area>/<module>.test.ts(x)` beside
  `<module>.ts(x)`, named after it. A file spanning several modules is split when
  touched. Shared harnesses and fixtures live in `src/test-utils/`; only
  `*.test.*` files may import them.
- Repo-wide guard/meta tests stay together in `tests/guards/`.
  `tests/preference-snapshots.test.ts` stays central: it pins a cross-module
  identity contract with no single subject.
- Formatter and query-key tests are an output contract — must pass unmodified;
  if one must change, you changed output: justify it.
- A behavior change adds/updates the test that observes it (`rg` the module name
  in `src/` to find the owning file). Docs-only changes get no new test.

## Refactors

Zero visual/behavioral change: no class edits, no URL shape changes, no altered
toast text, no changed formatter output, no changed poll semantics — unless
explicitly asked. When unsure, skip and report instead of guessing.
