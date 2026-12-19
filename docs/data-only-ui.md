# Data-only UI (1.4.0)

The website renders server-owned facts. It does **not** decide permissions, capabilities, state,
actions, query results or playback policy. The contract comes from `@reelvault/sdk`; the server
side is documented in `../../reelvault/docs/server-capabilities.md` and
`../../reelvault/docs/query-contract.md`. House rules are in `../AGENTS.md` and the
`rv-frontend-data-only` skill.

## Viewer

- `useViewer()` (`src/client/hooks/use-viewer.ts`) is the single authorization source. It loads the
  viewer through the per-slice `serverQueryOptions()` / `setupQueryOptions()` /
  `announcementQueryOptions()` / `permissionsQueryOptions()` / `navigationQueryOptions()` options
  and the matching `viewerKeys.server()` / `setup()` / `announcement()` / `permissions()` /
  `navigation()` keys (`src/client/utils/query-keys.ts`), with a bounded retry. The same options
  are shared with router guards outside hooks via `createViewerLoader()`.
- The viewer is composed from separate resources (there is no bootstrap route since 1.7): the public
  bare `GET /server` (no `include=capabilities` — capabilities come from `/me/permissions`),
  `GET /setup` and `GET /announcement` are read first; when setup is complete and a session may
  exist, `GET /me`, `GET /me/permissions` and `GET /me/navigation` follow. Anonymous callers get
  `session: null`. Profile preferences are not part of the viewer — neither `GET /me` nor the
  session carries them; they load lazily through `useProfilePreferences()`
  (`src/client/hooks/use-profiles.ts`) when a screen needs them.
- Guards, nav and page visibility read `session.permissions` (via `hasPermission`) and
  `navigation`; route ids are mapped to local paths by the shell. See `src/utils/viewer-navigation.ts`.
  Admin access is `hasPermission("admin.access")` from `useViewer()` / `useMePermissions()`
  (also exposed as `isAdmin` / `useIsAdmin()`); never branch on `user.role` or a local
  `isAdminUser` helper — the static guards in `tests/guards/static-guards.test.ts` forbid that
  pattern in the shell, details, cards and file views.
- Capability checks come from `session.capabilities` (from `/me/permissions`), never from a feature
  flag guessed in the browser. If a screen needs a fact that `/server`, `/setup` or `/me` does not send, that
  is a server contract change, not a local patch.

## Actions and state

- **State is a fact.** `userState` on the details view carries `inWatchlist`, `rating`, `isWatched`
  and `progress`; playback progress, job state and lifecycle state are server facts. Render them.
- **Actions are policy.** DTOs may carry `actions: { play?, download?, edit?, delete?, refresh?,
  identify?, manage?, install?, cancel?, rollback? }`. Each entry is `{ allowed, reason? }`.
  Disable, hide or explain a control from `allowed` and the translated `reason`; a missing action
  means it is not offered. Never refuse an action locally from `user.role` or a guessed capability.
- Reason strings are stable server codes. Translate them with `translateByKey(code, params)` /
  `translateError(error, fallback)` and paraglide `m.*`; never show an API message or branch on
  translated text. Add new reason keys to both `messages/en.json` and `messages/pl.json`.
- Cards and list rows that have no per-item action block use the viewer's permission for gating
  (see `src/components/cards/use-metadata-card-actions.ts`). Detail, player and admin surfaces use
  the DTO's action block. Do not mix the two sources for the same decision.
- Player decisions (`smartPlay`, `nextEpisode`, capabilities, actions) come from the server view.
  The client owns only the media element/HLS lifecycle and the playhead store
  (`usePlayerTime`/`applyTime`). Respect the fragile-zone rules in `../AGENTS.md` for effect deps
  and async timing.

## Queries, filters and facets

- The server owns pagination, filtering, sorting and counts. Send `page`, `limit`, `cursor`, `q`,
  `fields`, `include`, `sortBy`, `sortOrder` and typed filters to the route; use existing hooks in
  `src/client/hooks/` and keys only from factories in `src/client/utils/query-keys.ts`.
- Never fetch a full list and filter, sort or paginate it in the browser. Never recreate a server
  filter rule locally. One endpoint shape = one query key; different request payloads need a
  discriminant in the key.
- Page envelopes always carry `data`, `page`, `limit`, `total`, `totalPages` and `hasMore`.
  `hasMore` is the load-more signal for both offset and cursor pages; do not infer it from
  `data.length` vs `limit`. `page` + `cursor` is a server-side validation error — never send both.
- Facets are requested by name (`facets`, at most 10) and returned as typed counts with an
  `exhaustive` flag; a facet excludes its own filter. Render the counts the server sends. Values
  for filter controls come from `GET /metadata/filter-options` (global counts, cached by the server
  and invalidated after a scan), not from a full catalog fetch. See `useUniversalSearch()` and
  `src/pages/web/_libraries/components/library-toolbar.tsx`.
- Use `fields`/`include` to request what a view needs; a projection lists every field the component
  reads. Keyed pagination only for sorts with a server keyset implementation.
- Invalidate specific keys after a mutation, never a broad `*.all`; no double invalidation. Use
  `Promise.all` for independent invalidations and `removeQueries` for deleted entities. Realtime
  events must invalidate every affected key prefix. No unconditional `refetchInterval`; immutable
  data uses `staleTime: Infinity` with a matching invalidation path.
- Every mutation has `onError` → `toastError(msg, error, fallback)`. Import contract types from
  `@reelvault/sdk/client` type-only entry points; never hand-write a type that mirrors an API shape,
  and never import value symbols from the SDK root barrel.

## What stays client-side

- Rendering, interaction, focus, navigation paths, form presentation, i18n strings, optimistic UI,
  query-client cache keys/invalidation and the media element/HLS lifecycle.
- Local-only UI state such as open dialogs, hover/interaction flags and transient input values —
  as long as it never becomes an authorization, state or policy decision.
- Anything that needs a new server fact goes back to the server contract (`S`/`C`), not a component
  workaround. Cross-repo rules are in `../../AGENTS.md`.

## DoD for a data-only change

Verification is proportional to the diff (tiers in `../AGENTS.md`): scoped
`bunx biome check --write <changed files>` and `bunx oxlint --type-aware <changed files>` plus the
affected tests for the touched area; `bun run check-types` when shared types, query keys, route
search params or i18n keys changed; `bun run deadcode` only when exports or files were added,
removed or renamed; `bunx react-doctor@0.9.23 --scope changed --blocking warning` (no new
findings) for changed components/hooks. The full gate — `bun run lint:ci`, `bun run check-types`,
`bun run deadcode`, `bun run test`, `bun run build` and the full React Doctor score (100/100) —
is Tier 3 / release only. Never run a whole-repo `bun run format` / `bun run lint` on a dirty
tree. After a backend contract change, rebuild the SDK and refresh the local copy before running
these. Report what was run and its outcome; behavior changes get a `CHANGELOG.md` entry.
