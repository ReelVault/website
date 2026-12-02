# ReelVault Website

SPA: React 19 + Vite 8 + TanStack Router/Query/Form, Tailwind v4, shadcn. Package manager: Bun (`bun run`, never npm/yarn).
React Compiler is active: no manual `useMemo`/`useCallback`/`memo`.

## Skills

- ALWAYS load and follow the `karpathy-guidelines` skill from your agent environment before starting any task. Do not hardcode a local filesystem path in this repository; if the skill is not installed, ask the operator for it.

## Definition of done (MANDATORY, every task)

Before declaring work finished, run ALL of these from the repo ROOT and get them green:

```bash
bun run format
bun run lint
bun run check-types
bun run deadcode
bun run test
```

- Run them after your LAST code change, not just once midway. Any edit invalidates earlier results.
- `lint` = `lint:biome` (`biome check --write`: writes fixes and sorts imports) + `lint:oxlint` (type-aware). `format` = `biome format --write` (formatting only, no import sorting). Both write files; `lint:ci` (`biome check && oxlint --type-aware`) is read-only. Never hand-format.
- Fix failures at the root cause. Never report "done" with a red check. If a failure is pre-existing and unrelated, say so explicitly and show the evidence.
- Report what you ran and the outcome. Do not claim a check passed unless you actually ran it.
- Changed React components/hooks → also run `npx react-doctor@latest -y --score`; the score MUST be 100. Committing a lower score is a last resort for extreme necessity only, and needs the user's explicit approval first; the reason and the remaining findings go in the commit message. Debug findings: `bunx react-doctor@latest why <file:line>`, `bunx react-doctor@latest rules explain <rule>`.

## Changelog (MANDATORY)

- Update `CHANGELOG.md` in the same task as any behavior change, under the current unreleased version heading (`# vX.Y.Z`).
- Sections and their intent:
  - `### Features` — user-facing functionality and API changes.
  - `### UI` - visual changes, new components, and UX improvements.
  - `### Fixes` — concrete bugs and their causes.
  - `### Performance` — what was optimized, as prose/bullets. Keep smaller measurements and request counts inline in the change description; do not turn every change into a table row.
  - `### Performance benchmarks` — a short table of only the most important, actually measurable A/B results (`Before` / `After` / `Change`), with the measurement context.
  - `### Additional measurements` — optional compact bullet list of smaller results that do not warrant a table row.
- No `### Internal` section — refactors and tooling without user-visible or measurable impact are not logged.
- Write entries in English, without commit hashes.
- Never a bare "improved performance": every claimed change carries measured before/after numbers (bundle size and chunk counts from `bun run build` → `dist/`, API request counts per view, or the `react-doctor` score); include regressions.

### Release boundary (check before every entry)

- The unreleased version is the `package.json` version that has no git tag yet. Find the last released tag with `git tag --list 'v*' --sort=-v:refname | head -1` (currently `v1.3.6`), then list what changed with `git log --oneline <last-tag>..HEAD -- .`.
- `### Features` covers anything that did not exist at the last tag. Check with `git grep -l '<identifier>' <last-tag> -- src`: no hits means it is new.
- `### Fixes` and `### Performance` describe only behaviour that shipped in the last tag. A bug fix or speed-up for code that is itself new in the unreleased version is not logged. Drop it.
- Do not log release-process changes, such as version constants or version bumps (for example, "the expected contract is now 1.4.0").
- Pure refactors (a shared component replacing copies, renamed or moved code) with no user-visible or measurable effect are not logged. They fall under the "no Internal section" rule above.
- One section per type per version. Do not add a second `### Fixes`, `### UI` or `### Performance` to the same version; merge into the existing one.
- A version heading must match a tag or the `package.json` version. Do not create headings for versions that have not been released.
- Released sections (versions with a tag) are not reworded. The exception is a factual error, and then the git commit that shows it must be cited in the change.
- Do not keep intermediate measurements of a development pass (for example, a build size after each step). Keep only the final before/after numbers.
- The entry text is English only. Polish labels or translations are not allowed in changelog entries.

## Forbidden: silencing tools

Never suppress a problem instead of fixing it. No linter blocks these, so YOU must not:

- Suppression comments: `// biome-ignore`, `// oxlint-disable`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`.
- Config weakening: turning a rule off or downgrading it in `biome.jsonc`, `.oxlintrc.json` or `tsconfig.json`; adding paths to `ignores`/`ignorePatterns` or to the per-file `overrides` in `.oxlintrc.json` (`react/set-state-in-effect`, `react/no-danger`, ...). Existing entries are legacy debt, not precedent.
- Dead-code hiding: `knip.json` ignore entries. Delete the code.
- Test evasion: `test.skip`, `test.todo`, loosened assertions, deleting a failing test to get green.
- Bypassing git hooks (`--no-verify`).

If a rule seems genuinely wrong, STOP and ask. Do not work around it.
When a type error appears, fix the model, not the cast.

## Data-only UI

The server owns permissions, capabilities, state and actions; the website renders them. See the `rv-frontend-data-only` skill.

- Get authorization and navigation from the viewer provider backed by `/bootstrap` and `/me` (`permissions`, `capabilities`, `navigation`, preferences). No `role === "admin"` checks outside the viewer, no local permission rules.
- Render `state` (facts) and `actions` (`allowed`, `reason?`) from the server DTO; disable or explain an action from those fields, not from a role or guess.
- Never fetch a full list to filter, sort or paginate it in the browser. Send `page`, filters, `sortBy`, `fields`, `include` and facets to the server; use existing query hooks and key factories.
- Player decisions (`smartPlay`, `nextEpisode`, capabilities) come from the server; the client only drives the media element/HLS lifecycle.
- If a screen needs a fact the server does not send, change the server contract — do not patch it in the component.

## UI & state

- shadcn only — never hand-build Modal/Dropdown/Tabs. Tailwind v4 + `tailwind-merge` + `clsx`.
- `@tanstack/react-query` for async state. `@tanstack/react-form` for forms (admin: metadata/settings/libraries); auth forms stay on FormData.
- Check `src/client/hooks/*` before writing `useQuery`/`useMutation` inline.

## React Query

- Keys only from factories in `src/client/utils/query-keys.ts`. Never inline key arrays. One endpoint shape = one key (different `queryFn` payload → add a discriminant). No alias factories; delete unused entries.
- Invalidate specific keys, never a broad `*Keys.all` for a single-domain mutation. Never double-invalidate. Independent invalidations → `Promise.all`.
- After delete: `invalidate` + `removeQueries` for that entity's `byId`/`details`.
- Realtime events must invalidate every affected key prefix (check real names in `query-keys.ts`, don't guess).
- No unconditional `refetchInterval` — gate on active state, stop when idle. Immutable data → `staleTime: Infinity`. A long `staleTime` needs a matching invalidation path.
- Every mutation needs `onError` → `toastError(msg, error, fallback)` from `src/utils/toast-utils.ts`.

## Reuse before writing

Never reimplement: `formatCountdown`, `formatDuration(Precise)`, `formatTimestamp`, date formatters (`format-utils.ts`/`date-utils.ts`), `copyToClipboard`/`useCopyToClipboard()`, `CopyIcon`, `toastError`, `useDebounce`, `mapQueryError`/`emptyPagination`, `crypto.randomUUID()` (no `uuid` pkg), `AppEmptyState`/`AppLoadingState`/`Spinner`, pagination components, `translateError`/`translateByKey` (`translate-error.ts`), `getAppLocale`/`setAppLocale` (`locale.ts`).
Some formatters intentionally differ in edge-case output across call sites — verify equivalence before merging.

## i18n (paraglide-js)

- All UI strings: `import { m } from "@/paraglide/messages"` → `m.snake_case_key(params)`. Lint blocks literal text in JSX, but NOT strings in toasts, `aria-label`, `placeholder`, `title` — use `m.*` there too.
- Keys: flat snake_case, English words only (`admin_analytics_full_history`). Never Polish-named keys. Add every key to BOTH `messages/pl.json` and `messages/en.json` (1:1).
- Server error codes → `translateByKey(code, params)`; thrown values → `translateError(err, fallback)`. Wire-name code families keep their names — don't rename.
- Plurals = paraglide variant messages, not ICU `{x, plural}` and not ternaries.
- `src/paraglide/` is generated — never edit (`bun run i18n` compiles it). After removing UI, run `bun run i18n:unused`.

## Bundle, SDK & routing

- Heavy deps (`hls.js` etc.) → dynamic import at point of use. Routes via `lazyRouteComponent`; interaction-only components via `React.lazy` + `Suspense`.
- Never import value symbols from the `@reelvault/sdk` root barrel — use `@reelvault/sdk/client` (type-only imports are fine). Import SDK contract types, don't hand-write duplicates; use SDK union types, not loose `string`.
- New dependency → check bundle impact (`bun run build`, `dist/index.html`). No unreferenced assets in `public/`.
- URL state: TanStack Router `validateSearch` + sync hand-rolled validators (`src/types/search-params.ts`; no zod — route modules are in the eager graph). No manual `window.location`/`history`.
- `Route.useSearch()` / `useSearch({ from })` and `useParams({ from: "/route/$id" })` — never `strict: false` + cast.
- After backend contract changes: build the sdk (`bun run build` in the sibling `sdk/` repo), then refresh the local copy: `rm -rf node_modules/@reelvault/sdk && mkdir -p node_modules/@reelvault/sdk && cp -r ../sdk/dist node_modules/@reelvault/sdk/dist && cp ../sdk/package.json node_modules/@reelvault/sdk/package.json`. For releases the version comes from npm (tag `v*` in `sdk/` publishes).

## Player (`src/pages/player/`) — fragile zone

- Don't touch effect deps/async timing without deep analysis — the current guards are intentional race protection.
- Playhead lives in an external store (`usePlayerTime` = `useSyncExternalStore` over `player-time-store.ts`). All writes go through `applyTime()` in `use-player-controller.hook.ts`. Never reintroduce `currentTime` React state/context.
- Don't casually move fast-changing state (time/buffered) between context slices. Preserve the `Hls` lifecycle (xhrSetup 403/404/410 reconnect policy).

## Testing

- Tests in `tests/`. Formatter and query-key tests are an output contract — must pass unmodified; if one must change, you changed output: justify it.
- Before deleting code, verify zero refs with `rg` across `src/` + `tests/` — Knip misses object properties.

## Refactors

Zero visual/behavioral change: no class edits, no URL shape changes, no altered toast text, no changed formatter output, no changed poll semantics — unless explicitly asked. When unsure, skip and report instead of guessing.
