# v1.1.0

### Features

- **API keys admin page** — create, view-once secrets, scope selection and revocation.
- **Backup restore** with confirmation dialog on the database backups card.
- **Per-library metadata language** selector in the library create/edit forms (184 languages with endonyms).
- **Plugin catalog** cards show a "requires server ≥ X" badge when a plugin declares a version floor.
- **All admin settings fully localized** — every settings group and field has localized names and descriptions (no more raw keys).
- **Reorganized admin sidebar** with unified panel styling.

### Performance

- Initial shell diet: UI core and icon bundle removed from the eager chunk, entry bundle **243 KB → 184 KB**, fewer preloads; per-message locale modules replace per-message chunks.
- Dashboard mounts only the active and next hero backdrops (images **0.97 MB → 0.51 MB** per view); navbar notification list loads on open.
- Optimistic watchlist and rating toggles; shared polling helper replaces nine duplicated refetch intervals.

### Fixes

- Human-readable errors for 2FA-required logins, library/profile name conflicts and restore queuing.
- React purity issues resolved (React Compiler can now optimize the affected components).

# v1.2.0

## Features

- **Admin dashboard composite view** — the dashboard now loads from a single `GET /admin/dashboard-view`; its response seeds the stats, libraries, worker-operations, audit-feed, error-log and update-status caches with their exact keys before their sections mount, so those sections issue no fetches of their own.
- **Localized remote-access checks** — the remote-access card renders each check through `translateByKey(check.code, check.params)` from the server's structured `{ id, ok, code, params }` result; every `remote_access_*` code has matching `en`/`pl` messages.
- **Markdown release notes** — the updates page now renders release notes through `MarkdownText` with react-markdown, GFM and GitHub alert blocks inside a collapsible section.
- **URL-driven admin state** — settings, user search/paging, audit filters, subtitle filters, worker tabs/filters/paging, and collections/companies/taxonomy paging now live in the URL, making views linkable and preserving state across reloads.
- **Redesigned admin resources page** — resource history now uses a hand-rolled SVG chart for CPU/RAM/disk with theme tokens, exact-value tooltips, active-worker counts, 24h aggregates and threshold alerts; rescue state is shown as a prominent banner.
- **Server-version gating** — `minServerVersion` is now `1.2.0`; older servers show an explicit update-required state instead of an endless skeleton, while the rest of the admin panel remains usable.
- **Flat pagination envelopes** — admin hooks and pages now read `{ page, limit, total, totalPages, data }` directly from the server response.
- **Subtitle → media-file links** — subtitle rows show a shortened `mediaFileId` linking to the media-file page.
- **Offline-capable app shell (PWA)** — a service worker precaches the app shell and icons, runtime-caches content-hashed JS/CSS chunks, and allows repeat loads to work without a connection. API, realtime and media/subtitle requests are never intercepted, and the web app is installable with the correct `start_url`/`scope`.

## Fixes

### Playback

- **Quick Connect codes** — login and Quick Connect now share `formatQuickConnectCode`, so both surfaces use the canonical `XXX-XXX` format; the duplicated `getFormValue` helper was moved to `form-utils`.
- **User pause state** — explicit play/pause intent now survives reloads and gates delayed or automatic playback paths, preventing a later `canplay` or media-error recovery from unexpectedly resuming a paused stream.
- **Next episode on long shows** — the lookup now uses up to the server maximum (500), follows the default file and matches the current episode against all of its files.
- **Episodes drawer** — seasons are no longer truncated by the server's default page size; it requests up to 500 episodes, re-anchors on the watched season and scrolls after rendering. Selecting an episode also publishes the play intent.

### Admin & navigation

- **Library search** — removing `startTransition` from the controlled search input prevents letters from disappearing while typing; the debounce remains the app-wide 500 ms.
- **Collections/taxonomy pager** — navigation now uses URL paths instead of pathless `_web` layout IDs, and the taxonomy page parameter has a default.
- **Translations** — remaining hardcoded Polish/English UI strings now use paraglide keys.
- **Colors** — rating, compatibility, status, plugin, metadata-fallback and log-viewer accents now use semantic tokens instead of raw palette classes.
- **API-keys hierarchy** — the header now sits outside the `AdminSection` card and `api-keys` is included in `RESOURCE_KEYS`, fixing the breadcrumb fallback to Dashboard.

## Performance

This release is dominated by collapsing per-view request waterfalls into server composites, plus reducing polling, payload size, startup work and unnecessary main-thread work.

### Composite views

- **Admin dashboard** — one `GET /admin/dashboard-view` replaces the six requests fired on mount and seeds each consumer's exact cache key.
- **Player** — progress, markers, subtitles and the full media-file row now come from the single playback view instead of four parallel fetches.
- **Details** — seasons and complete episode lists now come from the details-view composite; the separate seasons fetch and infinite episode paging are removed, and the play button uses `view.smartPlay`.
- **Watchlist** — `GET /me/watchlist?hydrate=true` embeds each item's metadata card, removing the list → metadata waterfall.
- **Collection drawer** — one batch smart-play request (`metadataIds`, up to 50 IDs) replaces one request per collection item.
- **Hero slides** — all five smart-play suggestions are warmed in one parallel wave on mount and then read from cache.

### Polling & payloads

- **Shared worker subscription** — scheduled tasks and queue stats now share one `useWorkerStats` poller.
- **Adaptive process polling** — `useAdminProcesses` polls every 5 s while a process is running and every 30 s while idle.
- **On-demand media audit** — the full server-side media-file audit starts only when the audit view is opened.
- **Narrow admin payloads** — the admin media list requests only rendered columns instead of hydrating wide `videoStreams`/`metadata` relations.
- **Cache seeding** — `useAdminUserFull` seeds the plain-user cache; worker progress ticks coalesce-invalidate the operations list instead of refetching per event.

### Retry, polling & build

- **Bounded retries** — the SDK now retries transient failures once (`maxRetries: 3 → 1`), while React Query retries only errors marked `ReelVaultError.retryable`; non-retryable 4xx responses settle immediately.
- **Admin stats polling** — stats poll every 15 s while streams/jobs are active and back off to 60 s while idle.
- **Compression artifacts** — `.br`/`.gz` siblings are emitted only for files ≥ 1 KB and `index.html` is skipped, reducing compressed files from **659 → 362** and `dist/assets` from **11 MB → 8.9 MB**.

### Startup bundle

- **Navbar command palette** — cmdk is now a lazy chunk mounted only on ≥1536px screens or when opened; `web-layout` drops from **26.9 KB → 8.4 KB** brotli, with the palette fetched on demand.
- **Base-UI splitting** — the monolithic `ui-core` chunk is split per primitive, with shared internals moved into `ui-base`; the shell first-load graph drops from **367,189 B → 347,632 B** brotli and the base-ui payload from **76,690 B → 56,763 B**. The trade-off is 22 additional lazy vendor chunks.

### Request waterfalls

- **Player open** — removed the redundant metadata fetch and unused media prefetch.
- **Admin dashboard** — removed the loader prefetch for `admin/stats`, which is already seeded by the composite.
- **Hero slides** — five smart-play suggestions now warm in parallel with `Promise.allSettled` instead of a serial loop.
- **Navbar plugin search** — input is debounced like native search, issuing one provider request per settled value instead of one per keystroke.
- **Missing-translation refresh** — pages are fetched in parallel instead of up to 50 serial requests.
- **Remote control** — playback-session polling backs off from 15 s to 60 s when no session is running; realtime start/end events still refresh immediately.
- **Plugin catalog** — redundant catalog invalidation was removed and repository mutations now perform their invalidations in parallel.
- **Batch suggestions key** — the episodes-drawer query now uses the `["me","playback","suggestions"]` prefix so playback invalidations reach it.
- **Dashboard seeding** — cache seeding moved from render time into the query function.

### Render & main-thread work

- **Progress bar** — removed mirrored scrub state; the bar now renders once per playhead tick instead of twice.
- **Finish-time clock** — `Intl` formatting is cached per minute instead of running on every playhead tick.
- **Equalizer config** — `localStorage`/`JSON.parse` work is cached in memory and invalidated on save.
- **Hero rotation** — hidden tabs skip rotation ticks, avoiding offscreen state updates and backdrop decoding.
- **Next-episode lookup** — the season/episode sort moved into a pure module-level function so React Compiler can memoize it.
- **Offline shell** — the service worker precaches 8 shell/icon entries (42.3 KiB) and runtime-caches content-hashed chunks; installation does not download the ~4.5 MB app.

## Performance benchmarks

The table counts API requests fired by a cold open of each view (for the details page, requests beyond the composite it already calls). These are request-count and polling-frequency reductions, not timings.

| Area    | Benchmark                                           |    Before |     After |    Change |
| ------- | --------------------------------------------------- | --------: | --------: | --------: |
| Network | Admin dashboard — requests on mount                 |         6 |         1 |  **-83%** |
| Network | Player open — extra session-init requests           |         4 |         0 | **-100%** |
| Network | Details page — extra seasons + episodes requests    |        2+ |         0 | **-100%** |
| Network | Watchlist page — requests                           |         2 |         1 |  **-50%** |
| Network | Collection drawer, 50 items — smart-play calls      |        50 |         1 |  **-98%** |
| Network | Admin worker page — `getWorkers` pollers            |         2 |         1 |  **-50%** |
| Polling | Worker processes — idle poll interval               |       5 s |      30 s |  **-83%** |
| Polling | `admin/stats` — idle poll interval                  |      15 s |      60 s |  **-75%** |
| Network | Failing transient request — max attempts            |         8 |         4 |  **-50%** |
| Network | Non-retryable 4xx request — attempts                |         2 |         1 |  **-50%** |
| Build   | Precompressed artifacts (`.br` + `.gz`)             |       659 |       362 |  **-45%** |
| Bundle  | `web-layout` chunk (every authenticated page)       |   26.9 KB |    8.4 KB |  **-69%** |
| Bundle  | Shell first-load graph (entry + layout, brotli)     | 367,189 B | 347,632 B | **-5.3%** |
| Bundle  | Shell base-ui payload (brotli)                      |  76,690 B |  56,763 B |  **-26%** |
| Network | Player open — redundant metadata + media prefetches |         2 |         0 | **-100%** |
| Network | Admin dashboard — unused `admin/stats` prefetch     |         1 |         0 | **-100%** |
| Polling | Remote sessions — idle poll interval                |      15 s |      60 s |  **-75%** |

## Additional measurements

Only smaller measurements without a complete Before/After pair are kept here, so the main benchmark table stays limited to directly comparable results.

- Admin media-file audit — full server-side scans outside the audit view: **1 per page visit → 0**.
- Admin media list — removed `videoStreams` and `metadata` from the payload projection.
- User-detail page — same-row fetches: **3 → 2**.
- Hero slides — smart-play requests are warmed once on mount instead of once per rotation.
- i18n — **16** orphaned keys removed; new strings added 1:1 to `en.json` and `pl.json`.
- Updates route — lazy chunk is ~171 KB raw after adding Markdown dependencies; it remains outside the eager graph.
- Dead code — **−138 lines** across 32 files and **3 files deleted**.
- `react-doctor` score: **70** (threshold ≥ 70).
- Hero slides — up to 5 serial round-trips → 5 parallel.
- Missing-translation refresh — up to 50 sequential page fetches → parallel.
- Navbar plugin search — one provider request per keystroke → one per settled input with a 500 ms debounce.
- Plugin catalog — duplicate invalidation removed; repository invalidations now run concurrently.
- Player episodes drawer — batch smart-play key moved under `["me","playback","suggestions"]`.
- Player progress bar — renders per playhead tick: **2 → 1**.
- Player finish clock — `Intl` formatting runs once per minute instead of ~4×/s.
- Player equalizer — `localStorage` reads + `JSON.parse` per volume gesture → **0**.
- Player next-episode — season/episode map + sort runs only when its inputs change.
- Offline shell — `sw.js` (1.6 KB) + `workbox-*.js` (21.9 KB) are build-only; precache is 8 entries / 42.3 KiB and installation never downloads JS chunks.
- Repeat load — content-hashed chunks are served from the service-worker cache; only `index.html` is revalidated.

# v1.2.1

### Features

- **Trickplay storage usage** — Admin → Trickplay now shows a `used / budget` card with core artifact usage and the configured `system.artifacts.coreMaxStorageGb` budget, alongside the existing coverage counts.
- **Periodic library rescan setting** — Admin → Settings → Scanning now exposes `scanning.scheduledScanIntervalHours` (`0` = disabled), providing a safety net for network shares where file watching is unreliable.

### Fixes

#### Admin & dashboard

- **Admin libraries page crash** — the dashboard composite seeded the admin libraries cache with objects whose `paths` and statistics had been stripped by the response schema, causing `can't access property "length", e.paths is undefined` on first render. The dashboard contract now returns full library relations, restoring the storage breakdown with correct counts and sizes.
- **Admin artwork URLs** — analytics "Most popular productions", live activity and Insights/Wrapped slides extracted image IDs using the stale `/api/images/` pattern, causing posters to render as placeholders. The helper now correctly handles the server's `/v1/images/` URLs.

#### Settings & scanning

- **Probe-failed findings** — the new `probe_failed` scanner reason is now translated in the library "needs attention" dialog in both PL and EN, replacing the raw error code with a meaningful explanation.
- **Core artifact storage setting** — Admin → Settings → Trickplay now exposes `system.artifacts.coreMaxStorageGb` (`0` = automatic, 5% of the artifacts volume clamped to 5–100 GB). This caps preview sprites and other server-generated artifacts now that they are no longer charged against the per-plugin artifact quota, preventing large libraries from hitting the previous 512 MB limit.
- **Scan trickplay operations** — the website now reflects the consolidated scan behavior where a library scan creates a single trickplay operation per library instead of one operation per file.

# v1.2.2

### Fixes

- **Stale PWA shell could break the API origin** — the service worker served the precached app shell for every navigation, so a shell cached before the server's same-origin marker existed made the client target `api.<hostname>` and its status requests were blocked by the CSP. Navigations are now network-first with the precached shell as the offline fallback, so a fresh server response (marker included) always wins when online.
- **Templated plugin `submit` paths** — the `submit` schema action sent `action.path` verbatim instead of resolving `{{…}}` placeholders (unlike `call`/`delete`), so a dialog addressing a resource by id called the wrong URL.
- **Plugin dialog data sources and field defaults** — `{{…}}` placeholders in a data-source `path` were sent verbatim (the dialog fetched a literal `/reports/item/{{context.params.id}}` URL), and `default` values referencing `{{data.…}}` were collected before the source resolved, so selects and textareas stayed empty. Paths are now interpolated and data-driven defaults are applied to untouched fields once the source loads, while user edits are preserved.

# v1.3.0

### Features

#### Playback & watchlist

- **Playback quality settings** — Added HDR passthrough/SDR conversion and maximum stream bitrate options (no limit, 1.5, 4 or 8 Mb/s).
- **Playback speed up to 3×** — Added 2.5× and 3× playback speeds to the speed slider and keyboard shortcuts. Previously stored speeds above 2× are preserved.
- **Sleep timer** — Added timers for 15, 30, 45 or 60 minutes, plus an end-of-episode option that also disables autoplay. The timer survives episode changes and resets when leaving the player.
- **Playback preferences in the player menu** — Added immediate profile-level controls for autoplay and automatic intro skipping.
- **Rewind on resume** — Added a configurable 5–30 second rewind when resuming playback.
- **Subtitle language priorities** — Added an ordered fallback-language list and a preferred-languages-only filter. Subtitle search also suggests preferred languages and searches automatically when opened.
- **Watchlist improvements** — Added search and sorting by recently added, title or release date, with filtering across the entire loaded watchlist.
- **Watchlist auto-removal** — Added an option to remove watched movies and fully watched series from the watchlist, configurable globally by administrators and individually per profile.
- **Continue Watching controls** — Added the ability to hide a title without resetting its resume position. The title returns after playback starts again.
- **Watch-state controls** — Added title-level progress reset and season-level watched/unwatched actions.
- **Download management** — Added retry actions for failed or cancelled downloads, download storage usage, a navbar progress indicator and the ability to download an entire season while respecting profile concurrency and storage limits.
- **Collection-aware playback** — Autoplay and file-version switching preserve the active collection context.

#### Administration & monitoring

- **Plugin management** — Added dedicated catalog detail pages with descriptions, changelogs, versions, capabilities and trust warnings. Added archive validation, package metadata, update availability, version pinning, bulk enable/disable, configuration reset/import/export and CSP source controls.
- **Plugin interface controls** — Added per-plugin switches for pages, dialogs, tabs, buttons, widgets, search results and pre-playback content, with a master switch and a way to restore defaults.
- **Library scanning** — Added dedicated library editing and scan-findings pages, persistent ignore/restore actions, provider candidate searches and live scan progress.
- **Library health checks** — Added source-path validation, path-state details, last-scan information and FFmpeg-based checks for problematic files.
- **Trickplay management** — Added preview generation for individual titles, seasons or libraries, bulk generation, selected-file removal and artifact listings by owner and type. The interface reports completed, skipped, failed and pending work.
- **Media administration** — Added dedicated title and episode file pages, file re-identification, bulk metadata refresh, bulk artwork refresh and bulk deletion of media files and titles.
- **Admin list controls** — Added sorting, filtering and pagination for libraries, collections, metadata, subtitles, markers, genres and download jobs, with server-side filtering where supported.
- **Worker management** — Added pause/resume controls for scheduled tasks, retry actions for failed jobs, next-run information and watchdog recovery notices.
- **Live activity** — Added stream-slot usage, session log downloads, bulk stream termination and account-session management, including signing out selected users or all sessions for an account.
- **Audit log** — Added resource and administrator filters, search, CSV/JSON Lines export and activity summaries per administrator.
- **Logs & diagnostics** — Added log-file search, module and time filters, excluded-text filtering and complete ZIP archives containing rotated and FFmpeg logs.
- **Resource monitoring** — Added selectable history windows (1 hour, 6 hours, 24 hours or 7 days) and CSV/JSON export.
- **Database management** — Added migration status, backup downloads, integrity checks, database optimization and optional backup uploads.
- **API key management** — Added secret rotation, renaming, expiry editing and filtering for keys expiring within 14 days.
- **User administration** — Added role/status filters, last-activity and session information, and bulk session termination.
- **Settings management** — Added settings search, JSON export/import, cross-profile preference copying and refreshes when another administrator changes settings.
- **Plugin configuration** — Added localized setting labels, secret-preserving empty fields, field-level validation, configuration import/export and clearer upgrade failure reporting.
- **New server settings** — Added controls for HLS muxing queue size, per-profile concurrent downloads, trickplay frames per file, plugin blob retention, per-plugin daily notifications, seek debounce and worker timeouts.
- **Playback analytics** — Added interrupted-play classification and a configurable minimum playback duration, defaulting to 60 seconds.
- **Notifications** — Added per-type muting, dismissal actions and filtering-aware bulk read actions.
- **Profile security** — Added password changes, two-factor backup-code regeneration, remaining-code counts and profile PIN removal.
- **Profile preferences** — Added copying preferences from another profile, configurable subtitle defaults and optional hidden pages.
- **Settings safety** — Added in-app confirmation before leaving with unsaved changes, plus browser confirmation when closing or reloading the tab.
- **Restart safeguards** — Added active-stream warnings before server updates, rollbacks and database restores that would interrupt playback.
- **Dashboard empty state** — Added contextual next steps when there is no content to feature.
- **Playback diagnostics** — Added a copyable error report containing the page, time, browser and title ID, without stream addresses or tokens.
- **Plugin settings errors** — Added inline validation messages when the server identifies a rejected configuration field.

### UI

#### Typography & visual consistency

- **Readable text across the app** — Raised 7–11 px text outside the player to at least 12 px and converted tracked, all-caps labels to sentence case, while retaining decorative capitals in the footer.
- **New typefaces** — Introduced self-hosted Figtree for body text and Bricolage Grotesque for headings, keeping typography consistent offline and on local networks.
- **Consistent shared components** — Centralized the appearance of buttons, badges, cards, dialogs, inputs, labels, tables, tabs, menus, selects, sidebars and other shared UI primitives. Pages now pass semantic variants and layout instead of duplicating visual classes.
- **Player interface refinements** — Moved the equalizer into a top drawer that leaves the video accessible, improved audio-track switching feedback and clarified preparation-completion notifications.
- **Rating badge visibility** — Added a profile-level option to hide rating badges from poster cards.

#### Mobile & responsive layouts

- **Phone-first controls** — Standardized buttons, text fields, selects and most interactive controls to a 40 px height or touch target on phones, while preserving denser desktop sizing.
- **Responsive dialogs** — Dialogs become bottom sheets on narrow screens, with internal scrolling and a visible footer; larger screens retain centered dialogs.
- **Home and library layouts** — Shortened hero and header sections to bring titles above the fold, moved hero actions within thumb reach and strengthened the mobile artwork overlay for text contrast.
- **Responsive navigation** — Tightened navbar spacing below 1536 px and prevented labels from wrapping at 1280 px. Admin navigation switches to a sheet below 1024 px.
- **Responsive admin pages** — Fixed content columns and grids that expanded beyond the viewport. Wide content now scrolls inside its own container rather than pushing the entire page sideways.
- **Mobile analytics** — Replaced wide analytics tables with labelled cards below 768 px and allowed the period selector to wrap.
- **Profile picker layout** — Fixed profile cards being compressed to 32 px on larger screens and enabled two profile tiles side by side on phones.
- **Touch-friendly actions** — Made previously hover-only media actions visible on touch devices and available through keyboard focus.
- **Player menus and controls** — Fixed clipped tabs, track names and menus on phones, increased small touch targets and made the next-episode button available on narrow screens.
- **Mobile admin controls** — Standardized filters, selects, tabs, settings fields, pagination controls, sidebar links and action buttons for touch input.
- **Responsive worker dashboard** — Adjusted allocation cards to use two columns at 1024 px and three from 1280 px; long job names and error sources no longer push status information out of their cards.
- **Improved profile and account labels** — Standardized profile names, account-ID copy labels and sign-in password visibility controls.
- **Admin detail navigation** — Increased the touch area of back links and copy-ID actions without enlarging their icons.

#### Playback & streaming

- **Transcode progress** — Made the preparation-progress overlay more visible, added a percentage tooltip and fixed polling stopping after a seek.
- **Skip controls during buffering** — Intro, recap and credits skip buttons remain hidden while playback is buffering, stalled or failed.
- **HDR fallback messaging** — The player now reports when tone mapping is unavailable instead of claiming that conversion to SDR is occurring.
- **Audio-track switching** — Displays the correct “Switching audio track…” status instead of the unrelated quality-change message.
- **Collection context** — Fixed collection context being lost when automatically advancing or switching a file version.
- **Playback end reasons** — Replaced internal session-ending codes with translated descriptions while preserving administrator-entered reasons.
- **Playback preparation notices** — Avoided redundant completion messages when a title was already prepared before the player opened.

#### Libraries, metadata & downloads

- **Watchlist pagination** — Fixed the watchlist loading only the first 20 titles, which also produced incorrect totals and movie/series statistics.
- **Library file filtering** — Fixed the Files action ignoring the selected library; added a control to clear the filter.
- **Plugin list filtering** — Search and category filters now apply to installed plugins as well as catalog entries.
- **Worker operation counts** — Fixed active-operation badges counting only the first 50 entries.
- **Worker filters** — Fixed Scheduled and Active now returning empty lists despite correct counters, and added an explicit empty state when no jobs match.
- **Download and plugin errors** — Added translated messages for full queues and quotas, unavailable files, unsupported retries, and plugin registration limits.
- **Scan error translation** — Replaced the raw `scan_reason_probe_failed` key with its translated message.
- **Global-search requests** — Preserved the requester's account name when creating a media request from global search.
- **Library empty state** — Regular users are now directed to contact the server administrator instead of opening administrator-only settings.

#### Administration & data consistency

- **Confirmation before destructive actions** — Added confirmation for account deletion, log-file deletion and plugin actions that require approval.
- **In-app confirmation dialogs** — Replaced browser-native confirmation boxes for live-stream termination and plugin actions with consistent application dialogs.
- **Database backup errors** — Failed backups now explain that writing failed and suggest checking available disk space and the backup directory.
- **Backup-code handling** — Prevented two-factor backup codes from disappearing when a dialog closes. Codes remain visible until Finish, and success feedback appears only when two-factor authentication was just enabled.
- **Settings persistence** — Warns before leaving settings with unsaved changes, including when closing or reloading the browser tab.
- **Subtitle and marker lists** — Fixed list operations and filters that previously missed records beyond the initially loaded page or could drop markers when saving or deleting them.
- **Plugin settings** — Unsaved changes now trigger a leave confirmation, and rejected values show field-level feedback where available.
- **Two-factor setup** — Fixed invalid nested button/link usage in settings and the mobile menu that generated console errors.
- **Button accessibility** — Button-styled links now expose the correct link role to screen readers.
- **Assistive subtitles** — Exposed active subtitles through a hidden WebVTT track for assistive technology without duplicating on-screen captions.
- **Plugin error messages** — Shows translated explanations for known server error codes, falling back to the original server message when no translation exists.
- **Account error messages** — Added translated feedback for duplicate emails, blocked accounts, invalid email addresses and rejected requests.
- **Clipboard feedback** — Localized log and operation-ID copy notifications.
- **List query errors** — Added translated messages for invalid cursors, oversized fields, excessive or deeply nested filters and too many filter values.
- **Unknown cast and crew names** — Uses the translated “Unknown person” label instead of hardcoded Polish text.
- **Settings descriptions** — Clarified that HLS segment-length changes take effect after a server restart.
- **Expired quick-connect codes** — Expired codes now stop polling and offer a way to generate a new code.
- **PIN attempt feedback** — Failed profile PIN attempts show the remaining attempts; locked profiles show the remaining wait time.
- **Stored secrets** — Empty plugin secret fields no longer imply that a stored value will be cleared.
- **Download cancellation and updates** — Cancelled update runs are identified in history, and update/restore failures blocked by active streams report the stream count.
- **Native player hooks** — Removed unused Capacitor keep-awake and landscape-lock hooks; web and PWA playback behavior remains unchanged.

### Performance

- **Reduced duplicated frontend code** — Removed the unused Capacitor shim, an unused subtitle hook, an unused episodes infinite query and 41 unused shadcn declarations/exports. Consolidated duplicate implementations of admin/user preference forms, navbar and plugin-slot link lists, and details/dashboard rails.
- **Centralized shared UI styling** — Reduced visual class overrides at shared-component call sites from 1,470 to 352. Of the remaining usages, 188 are intentionally retained Skeleton placeholder sizes and container gaps. Dynamic class strings containing visual tokens decreased from 71 to 24.
- **Static UI regression guard** — Added `tests/ui-classname-guard.test.ts` to prevent pages from introducing new visual overrides to shared components.

Production build using `bun run build`. Bundle sizes are the emitted bytes in `dist/`, not gzipped.

| Metric                                             |      Before |       After |            Change |
| -------------------------------------------------- | ----------: | ----------: | ----------------: |
| Emitted JavaScript                                 | 4,965,838 B | 4,946,072 B | −19,766 B (−0.4%) |
| Emitted JS files, including chunks and PWA workers |         385 |         387 |        +2 (+0.5%) |
| `react-doctor` score                               |          70 |          71 |                +1 |

The two additional emitted files are the `details-rail` and `provider-candidate-card` shared modules, now produced as separate chunks. The bundle is smaller overall, but the number of emitted files increased.

# v1.3.1

## Features

#### Account & security

- **Security page** — Password and two-factor authentication moved from profile settings to a dedicated Security page, linked from the user navigation.

## UI

#### Plugin management

- **Account menu button** — The profile trigger is now an avatar-only button the same size as the notification and language buttons; the profile name stays in the menu header.
- **Plugin entries in the profile menu** — Rows contributed by plugins now use the same size as the built-in rows, so the menu reads as one list.
- **Plugin version history** — Revision rows have more padding, larger version and date text, and the expand arrow sits at the trailing edge so each row is readable at a glance.
- **Installed plugin cards** — Redesigned around a larger name and version, counters shown as tiles, capabilities as chips and a compact action footer. Less frequent actions (pin version, CSP, details, reload) moved into a ⋮ menu.

#### Spacing & alignment

- **Search dialog header** — The header now uses the same horizontal padding as the search field and footer.
- **Library navigation buttons** — Added spacing between the previous/next library name and its arrow button.
- **Library filters** — The empty gap below the closed advanced filters is gone, so the filter panel has equal top and bottom padding.
- **Device sessions** — Session cards have horizontal padding, so icons, names and log-out buttons no longer touch the card edge.
- **Admin media files** — File cards have inner padding around the checkbox, title, badges and stats row.
- **User sidebar** — The log-out row has bottom padding on desktop.
- **Library floating panel** — The panel has horizontal padding, so its icon and back-to-top button no longer touch the card edges, and the divider between them is vertical.
- **Admin marker cards** — The mobile marker cards have horizontal padding, so the marker type, time, file link and buttons no longer touch the card edges.
- **Admin media file header** — The file title, badges and action buttons have horizontal padding inside the header card.
- **Media file versions on the details page** — Each version card has horizontal padding, so the title, badges and Play button no longer touch the card edge.

#### Profile creation

- **Avatar picker redesign** — The avatar grid shows four columns on phones and five from `sm`. Each avatar fills a square tile, the selected one has a border and a check badge, and the grid no longer scrolls inside a fixed-height box.
- **Avatar style tabs** — Style tiles are 96 × 80 px cards with the icon and the translated style name, so the selected state no longer clips the label. From `md` the styles form a five-column grid instead of a horizontal scroller with a clipped last tab.
- **Copy-from-profile footer** — On desktop the copy-from picker sits on the left of the footer and the save button on the right. On phones they stack as before.
- **Profile picker tiles are squares** — Profiles on the "Who's watching" screen use the same rounded square as the Add profile tile, so the grid no longer mixes circles and squares.

### Fixes

#### Administration & layout

- **Admin sidebar search** — The search icon overlapped the placeholder on desktop: the input's responsive horizontal padding overrode the left padding. The field now uses the input's leading-icon padding.

#### Realtime & playback

- **Stale data after a realtime drop** — When the realtime socket re-opens after a drop (server restart, backup restore, network loss), the queries on screen are refetched. Events sent while the socket was down are not replayed, so lists and counters could keep showing old values until the next event or a manual reload.
- **Subtitles rendered without `innerHTML`** — Cue markup is parsed into text runs and rendered as React nodes. The sanitizer stays the first guard, and the subtitle styling is unchanged.
- **Caption track text** — The `<track>` used for assistive technology showed raw entities (`&amp;`) and merged lines of a multi-line cue, because the tag stripping dropped `<br />` without a line break. It now decodes entities and keeps line breaks.

#### Profile creation

- **Avatar thumbnails at 10 px** — The grid tiles were `Button`s with the default height class and an inline `<picture>` wrapper, so the `<img>` had no block to fill and rendered at 10 × 10 px inside 32 × 32 px buttons. Tiles now use explicit classes and fill their square cell.
- **Style tab labels clipped** — The style tabs combined a fixed size with the default button height, so the height class won and the label spilled out of the selected box. The tabs now set their height explicitly, including from `sm`.
- **Polish name of the "Thumbs" style** — `auth_style_thumbs` in `messages/pl.json` was "Tamby"; it is now "Kciuki".

### Performance

- **Message catalog split per key** — Paraglide now emits one module per message key (`outputStructure: "message-modules"`) instead of a single `locale-modules` barrel. The barrel exported all 4,501 keys, so any lazy page that used one key pulled the catalog for both locales into a shared chunk that the entry preloaded on every visit. Each key now lives in the chunks that use it: the critical path (entry + modulepreload) falls from 364,881 B to 213,896 B gzipped, and the modulepreload list from 16 files to 12. The entry grows by 53,534 B raw because the keys the shell uses moved into it.
- **Lighter player HLS build** — the player loads `hls.js/light`, which drops alternate audio, subtitle tracks, EME, CMCD and interstitials. The server streams single-variant fMP4 HLS and subtitles render in the app, so none of those are used. The player chunk falls from 575,491 B to 360,178 B raw (−37%) and from 177,014 B to 113,266 B gzipped (−36%).
- **Trade-off of the key split** — the build emits 172 more JS files (386 → 558). Brotli bytes across all JS grow by 23,135 B (+1.7%) because smaller chunks compress less well together, while total raw JS falls by 261,511 B (−5.3%).

### Performance benchmarks

Production build served by `server.ts` (precompressed `.br`/`.gz`), headless Chrome in mobile emulation (390 × 844), cold cache, service worker blocked, median of 5 runs. Fast 4G: 150 ms RTT, 1.6 Mbps. Slow 4G + CPU 4×: 400 ms RTT, 400 kbps, 4× CPU slowdown. Baseline: the tree before this change.

| Area    | Benchmark                                      |    Before |     After |   Change |
| ------- | ---------------------------------------------- | --------: | --------: | -------: |
| Bundle  | Critical path JS, gzip (entry + modulepreload) | 364,881 B | 213,896 B | **−41%** |
| Bundle  | Player HLS chunk, gzip                         | 177,014 B | 113,266 B | **−36%** |
| Network | `/auth/login` JS transferred, Fast 4G          | 479,402 B | 379,091 B | **−21%** |
| Paint   | `/auth/login` FCP, Fast 4G                     |  3,400 ms |  2,936 ms | **−14%** |
| Paint   | `/auth/login` LCP, Fast 4G                     |  3,812 ms |  3,368 ms | **−12%** |
| Paint   | `/auth/login` FCP, Slow 4G + CPU 4×            | 11,540 ms |  9,700 ms | **−16%** |
| Paint   | `/auth/login` load event, Slow 4G + CPU 4×     |  7,597 ms |  5,334 ms | **−30%** |

### Additional measurements

- `/quick-connect` (lazy route), Fast 4G: FCP 3,388 → 2,880 ms (−15%), LCP 3,800 → 3,324 ms (−13%), load event 1,989 → 1,419 ms (−29%), JS transferred 479,206 → 378,687 B (−21%).
- `/quick-connect`, Slow 4G + CPU 4×: FCP 11,448 → 9,524 ms (−17%), LCP 12,824 → 11,152 ms (−13%), load event 7,599 → 5,334 ms (−30%).
- Modulepreload bytes: 1,131,905 → 476,781 B raw (−58%), 316,703 → 146,647 B gzip (−54%).
- Total JS: 4,955,841 → 4,694,330 B raw (−5.3%), 1,627,048 → 1,619,191 B gzip (−0.5%).
- Regression: JS requests per cold load rise from 110 to 113 on `/auth/login` and from 109 to 111 on `/quick-connect`, because the split chunks are statically imported and fetched in parallel from the modulepreload list.
- `react-doctor` score: 81 (threshold 70).

# v1.3.2

### Features

- **Dedicated global search page** — the navbar search and `Ctrl+K` now open `/search` instead of a dialog. The query lives in `?q=`, so results are shareable and Back from a title returns to the same search.

### UI

- **Full-width search results** — the new page uses the whole content area for larger poster, people, collection, genre and external-catalog sections, with section counts and a persistent external-catalog toggle.

### Fixes

- **Chromium search result navigation** — search results are real links now. The old dialog mixed `cmdk` selection, a synthetic history entry and programmatic navigation, which could swallow the click in Chromium-based browsers while working in Firefox.
- **Resource alerts showed raw codes** — `system.memory_high`, `system.memory_critical` and `system.disk_low` now render translated with the rounded reading ("Memory usage is high (87%)"); unknown codes keep their raw key.

### Performance

- **Error catalog out of the startup bundle** — loaded on demand by `toastError`, the route error screen and `AppErrorState`. Eager JS 180.4 → 163.7 KB br; the catalog is a 17.6 KB br chunk requested only by error paths and admin pages that show translated codes.
- **Route loaders no longer pull hooks into the startup bundle** — query options are imported inside the existing fire-and-forget prefetch (23 route files); library options moved to `src/client/library-queries.ts`. Eager JS 163.7 → 146.7 KB br (−18.7% overall), modulepreloads 12 → 9.
- **Release-notes markdown loads on first expand** — updates route chunk 47.7 → 7.1 KB br; the react-markdown chunk (42.1 KB br) is fetched only when a note is opened.

### Performance benchmarks

Brotli sizes of the eager files plus the files a route adds on first navigation.

| Area   | Benchmark        |   Before |    After |     Change |
| ------ | ---------------- | -------: | -------: | ---------: |
| Bundle | Eager JS         | 180.4 KB | 146.7 KB | **−18.7%** |
| Bundle | Eager JS files   |       13 |       10 |         −3 |
| Route  | `/dashboard`     | 301.6 KB | 278.7 KB |      −7.6% |
| Route  | `/auth/login`    | 257.2 KB | 225.3 KB |     −12.4% |
| Route  | `/search`        | 245.3 KB | 212.0 KB | **−13.6%** |
| Route  | Library view     | 319.4 KB | 298.7 KB |      −6.5% |
| Route  | `/details/$id`   | 283.1 KB | 256.5 KB |      −9.4% |
| Route  | `/player/$id`    | 282.0 KB | 259.3 KB |      −8.1% |
| Route  | `/admin/updates` | 299.2 KB | 242.4 KB | **−19.0%** |

### Additional measurements

- Requests per route +0–10 (finer chunks, parallel over HTTP/2). Total JS 4,536 → 4,554 KB raw, 559 → 587 files.
- Regression: `/admin/media` −3.2% and `/admin/settings` −5.1% only, because both render translated codes inline.
- `react-doctor` score: 81.

# v1.3.3

### Fixes

- **Plugin search requests** — a title already pending, approved or in progress no longer offers the request action again, and a rejected request is reported as failed instead of showing a success toast.
- **Player recovery** — heartbeat requests no longer stack while a slow keep-alive is in flight, a dead session stops its transcode/diagnostics polls, and leaving the player no longer invalidates the same four playback caches twice.
- **Player position** — stale seek responses are ignored, and Media Session position updates are throttled to once per second while playing (paused seeks still update immediately).
- **Playback session creation** — a failed release of the previous session no longer discards a valid new session, and a slower failed request can no longer invalidate a newer configuration.
- **Player startup** — a failed hls.js chunk now shows the player error UI instead of an endless loading overlay; route chunks retry after a rejected dynamic import and time out instead of suspending forever.
- **Plugin surfaces** — schema defaults that resolve to objects no longer rewrite the form on every render, and a plugin update now asks for a page reload instead of silently keeping the old custom element.
- **Polling** — status pollers stop after three consecutive failures, so an expired session or a missing operation is not hammered every 1.5–5 s forever.
- **Realtime reconnect** — only active queries are invalidated, and React Query's own reconnect refetch is disabled, removing the double refetch storm.
- **Overlays and unsaved changes** — stacked overlays no longer close each other, and a navigation waiting for the unsaved-changes answer no longer hangs when the page unmounts.
- **Merge dialog** — candidates are filtered per current title instead of inside the shared cache, so opening it for another title no longer hides a valid candidate or offers the title itself.
- **Watchlist loading** — pages are fetched four at a time and capped at 10k titles instead of firing every page in parallel for very large lists.
- **Auth and boot** — network/5xx failures no longer redirect a signed-in user to the login page, and pending route loads show the app loading screen instead of a blank page.
- **Quick Connect** — authorization polling is sequential (recursive timeout) instead of stacking requests every 2.5 s.
- **Dates** — invalid API/plugin dates render an em dash instead of throwing `RangeError` from `Intl.DateTimeFormat`.
- **Desktop keyboard** — arrow keys scroll normally outside TV mode; Space on a focused player control activates that control instead of toggling playback.
- **PWA and proxy** — navigations fall back to the cached shell after 3 s, and the production proxy aborts the upstream request when the browser disconnects.
- **Local diagnostics** — uncaught browser errors, unhandled rejections and React render errors are logged locally with component context; no external error reporter is contacted.

### Performance

- **React Doctor score: 69 → 81** after fixing effect cleanup/timer false positives, plugin-context churn and the player heartbeat loop; the score is now above the project's 70 threshold.

# v1.3.4

### Features

- **Server 1.3.6 required** — the client now declares a 1.3.6 server floor; older servers show the update-required state instead of failing on the newer metadata, profile and plugin contracts.

### Fixes

- **Remote commands sent twice** — a lost WebSocket ack made the remote resend the same command over HTTP, so a relative seek jumped twice as far. Commands now go through the one HTTP send path and WebSocket stays the receive channel.
- **`media-file-card-actions` plugin slot** — documented as per-file card actions, it was mounted in every title card menu without any file context. It now renders as buttons on each media file card and passes `mediaFileId` in the slot params.
- **Untranslated text** — CPU profile and worker names on the resources page, the total watch time and per-play minutes in analytics, stream bitrates and the software-encoding label in live activity, download job statuses, a log line without a message and the plugin schema fallbacks ("No data", "Request failed", ...) were hard-coded English; they now come from the translations.
- **Match audit tab** — the tab showed the green "all clear" badge before any audit had run, even with mismatched files; it shows no badge until an audit has run.
- **Clearing metadata fields** — emptying the original title, overview, tagline, status, budget or revenue in the metadata editor kept the old value after saving; the editor now sends the cleared value.
- **Audit log labels** — the audit log, its resource filter, the entry inspector and the dashboard feed showed raw identifiers (`plugin_catalog_install`, `update`); resource types and actions now have names in both languages.
- **Plugin page titles** — a plugin page kept the browser-tab title of the page opened before it; it now shows the plugin page's name.
- **Profile PIN in settings** — the settings form accepted exactly 4 digits and said so, while the server, the unlock dialog and profile creation accept 4–8; a 5–8 digit PIN could not be set there. All PIN fields now share one 4–8 rule.
- **Muted notification types** — the settings list showed raw type identifiers such as `resource_alert`; server types now have readable names (plugin types keep their identifier).
- **Downloads page title** — the browser tab showed only "ReelVault" on the offline downloads page.
- **Avatars** — after one avatar image failed to load, every later avatar in the picker showed the placeholder.
- **Remote control** — the Play button reported itself as pressed while playing (screen readers).
- **Watchlist order** — pages of the watchlist were requested without an order, so items could repeat or go missing across pages; they are now fetched newest first.
- **Admin sidebar search** — a search matching only a plugin showed neither the plugin nor "no results" when the operations group was filtered out.
- **Plugins breadcrumb** — the plugin management page showed the raw key "plugins" as its breadcrumb and title.
- **Offline download cancel** — a failed cancel still said the download was cancelled and dropped the job.
- **Reassigning an episode** — editing the season or episode and clicking a result without searching again assigned the previous episode; the season field was also labelled "Episode number".
- **Bulk actions after a failure** — when a bulk refresh or delete stopped on a failed request, the chunks already processed were not refreshed in the lists; bulk-deleted titles stayed in cached details and rails.
- **Scan all libraries** — with the library list not loaded yet, the button scanned nothing but reported that every scan had started.
- **Stacked overlays and Back** — closing the top dialog could also close the one beneath it.
- **Error messages with missing values** — a parameterised server message that arrived without its values showed a sentence with blanks (for example "retry after seconds"); it now falls back to the plain message.
- **New-episode notifications** — the episode title was wrapped in Polish quotes in every language.
- **Refreshing a person** — the admin people list kept the old data until reload.
- **Purge and cleanup previews** — after clearing worker history or old logs, the preview kept the old counts; the worker-history error used a webhook message.
- **Rating stars** — a details refetch in flight could undo the star change made a moment before.
- **Next episode** — an episode whose season was missing from the list was treated as season 1, putting it first in the order.
- **Profile names** — an admin could save a blank or whitespace-only profile name.
- **Worker job details** — a job whose only detail was a non-text result (an object or a number) had no expand toggle, so its result could not be seen.
- **Worker dialogs** — inspecting another operation kept the previous page, search and filters; unsaved trigger edits were discarded whenever polling refreshed the task.
- **Setup wizard** — after Back and a page refresh, the wizard resumed at the later step.
- **Profile PIN** — a PIN shorter than 4 digits was only rejected by the server; the form now says so before submitting.
- **Quick Connect login** — after going back and returning, the header icon could show the code icon over the QR view.
- **Plugin schema surfaces** — reloading one data source could discard another source's in-flight result, leaving it empty; a surface on the details page kept the previous title's data after moving to another title; an action refreshed its own surface twice.
- **File scan duration** — an empty or invalid custom duration ran a full decode of the whole file, the same as the "All" preset; the Run button now stays disabled until the value is valid.
- **Provider order** — a failed reorder left the unsaved order on screen until reload; it now goes back to the saved order.
- **Deleting one subtitle** — the row's Delete removed the file without asking, and the id stayed in the bulk selection; it now asks first and leaves the selection.
- **Metadata locks** — "Lock all" skipped the collections field, though it has its own lock; every lock toggle is now typed against the lockable list. The tagline lock tooltip was hard-coded English.
- **Plugin settings** — a number field could not be cleared and retyped (clearing saved 0), and the hide-secret button was labelled "Show secret".
- **Server settings** — pressing Enter in a number or list field saved it twice.
- **Resource history** — the "7 days" window showed 24 hours (the server keeps 24 hours of metrics) and is gone; the chart now plots the whole selected window instead of the last 24 samples (about two minutes).
- **Plugin bulk actions** — picks hidden by a search or category filter were still counted and enabled or disabled.
- **Media refresh button** — the pending label was hard-coded Polish.
- **Sleep timer across episodes** — a "stop after N minutes" timer was cleared when the player advanced to the next episode; it now lasts for the whole viewing session.
- **Equalizer and volume** — turning the equalizer on raised a 50% volume to 100% and saved it.
- **Seek slider keys** — with the progress bar focused, the arrow keys moved 0.1 s; they now step 10 s like the player shortcuts, and Home/End jump to the start and end.
- **Seek feedback** — the number keys (10%–90%) and Home showed "+50s"-style text; they now show the target time.
- **Long-press 2x speed** — leaving the player while holding the long-press boost kept (and saved) the 2x rate.
- **"Stopped by admin"** — any playback error whose message contained "admin" ended the session as stopped by an administrator; only a 403 does now.
- **Subtitle style** — a failed save of size, position or colour now shows an error instead of failing silently.
- **"Disabled" labels** — the equalizer's flat preset and the resource monitoring settings used a webhook-specific translation; they use the shared one.
- **More double error toasts** — blocking, unblocking and role changes, deleting a user from its page, signing out, signing out other devices, live-stream playback commands and deleting a download each showed two error messages for one failure.
- **Analytics "Full history"** — the option could not be selected; it fell back to 30 days.
- **Admin dashboard errors** — any failure of the dashboard request said the server was too old; only a missing route (404) says that now, other failures show the error with a retry.
- **Deleting a library** — "Delete library" in the card's menu and right-click menu deleted at once; it now asks for the same confirmation as the trash button.
- **Library spinners** — starting a second scan or delete cleared the spinner of the first library while its request was still running.
- **Library error check** — a failed status request showed "running 0%" forever; it now reports the check as failed.
- **Genres** — the "no genres" empty state flashed while the first page loaded.
- **Collection order** — after saving a manual order, reopening the editor showed the old order for up to 5 minutes.
- **Stray "0" next to file details** — durations, bitrates, sizes, years and runtime limits of zero rendered a literal "0" in file cards, stream lists, download jobs, history and live streams; they are now hidden.
- **Copy buttons** — a failed copy no longer flips the icon to "copied", the new API key secret reports a failed copy instead of always toasting success, and the audit inspector's three copy buttons no longer light up together.
- **Search fields and the Back button** — on the admin media and metadata lists and the search page, Back restored the URL but the field kept (and on admin pages re-applied) the previously typed term. The fields now read the URL directly.
- **Double toasts** — deleting a user, deleting a download job and stopping a live stream each showed two messages for one result.
- **Create user** — a failed create closed the dialog and cleared what was typed; the dialog now stays open.
- **Errors shown as empty** — update history, the plugin catalog entry, a plugin's page and the FFmpeg diagnostics showed "empty", "not found" or nothing when their request failed; they now show the error with a retry.
- **Recently added in libraries and collections** — the library "Recently added" sort and the collection "Recently added" order use the newest file, like the dashboard row, so a show that gets new episodes moves up.
- **Library grid** — a failed "load more" keeps the loaded titles and offers a retry under the grid instead of replacing the whole grid with an error. Page 1 prefetched by the route is now used on first paint; the prefetch and the grid asked for different default sorting, so the grid always started from a skeleton.
- **Linked files in the metadata editor** — the section showed "No linked files" when the title had files and an empty list when it had none.
- **Quick Connect on the login page** — the "Log in with code" button required 8 characters while codes have 6, so it never enabled. All three code fields now share one completeness rule.
- **Stale file data after refresh, scan or edit** — media-file mutations and the library-scan event invalidated a cache key no query used, so file details (duration, streams, relations) stayed stale for up to 10 minutes. They now refresh the media-files queries.
- **Downloaded subtitles in the player** — a subtitle fetched from a provider is listed and shown at once; the download refreshed a list no view reads, so the new track appeared only after the playback view refetched.
- **Recently added** — a show that gets new episodes moves to the front of the dashboard's "Recently added" row. The row sorted by when the title was first inserted, so an existing show never came back after its new episodes were added; it now sorts by the newest file and lists only titles with files.
- **Plugin reload notice** — opening a plugin page no longer shows "The plugin was updated. Reload the page" when nothing was updated. The host recorded only the element it asked a plugin module for, so any other element registered by the same module looked like an older version. Imports are now tracked per module URL and shared between elements mounting at the same time; a real version change still asks for a reload.

# v1.3.5

### Fixes

- **Final playback position on close** — the progress write sent during page teardown could be cancelled, so the last heartbeat (~10 s) was the newest saved position. The write now uses keepalive and survives closing the player.

# v1.3.6

### UI

- **Separate movie and show recommendations** — Discover shows "Movies for you" and "Shows for you" rows when the server sends them, and keeps the single "For you" row for older servers.
- **Why a title is recommended** — each recommended card shows a short reason under the year, such as "More from …", "Because you watched …" or a shared crew member with the job name the metadata provider uses ("Director: …"), in the app's language.

# v1.4.0

### UI

- **Account pages use the full window width** — the content area of settings, security, devices, history, notifications, downloads, remote and insights no longer stops at 1280 px, so it matches the admin panel. Text blocks and form fields keep their own width limits, so the reading measure stays the same. The two-factor setup flow keeps its narrow column on purpose.
- **Account pages use the site's page header** — settings, security, two-factor, devices, history, notifications, downloads, remote and insights now render the same header as the public pages: the title, the description under it, and actions on the right. The small label above each title is gone, because the sidebar already names the section. Their content starts 40 px below the header on every page (the spacing differed between 32 and 40 px), and the card and section titles use the site's heading font instead of the body font. Translation keys that became unused were deleted from both locales: 5,810 → 5,805 keys per locale.
- **One media tile everywhere** — posters, backdrops, continue-watching, search results, collection cards and person portraits share a single `.cinema-poster` recipe: the same rounded corners, no border, and a thin green ring on hover. The hover ring was transparent before (only the scale showed), so the green ring is new. Collection and person cards used to show a border and shadow instead, so they now match the rest of the grid. Measured with `react-doctor`: score 77 before and after.
- **Pagination buttons are real buttons** — Previous and Next were links to `#` that only looked disabled. They are now buttons with the native disabled state, so screen readers announce them as buttons and a disabled one cannot be activated. Two tests that looked up them as links now look up buttons.
- **Hero titles use one display size** — the dashboard hero and the profile picker title drop from `md:text-7xl` / `lg:text-7xl` (72 px) to `lg:text-6xl` (60 px at 1440 px), matching the section titles.
- **Touch targets for small icon buttons** — `icon-xs` buttons (24 px) grow to 40 px on coarse pointers, so the small icon controls on phones are as easy to tap as the other buttons.
- **Poster actions on touch screens** — the play and menu overlay on a poster stays visible on touch devices, where there is no hover. Before, the actions appeared only on hover, which phones do not have.
- **Page headers without captions** — the eyebrow label and the description paragraph are gone from the public page headers (companies, details, discovery, my list, person, search, taxonomy, upcoming, watchlist, collections, media files). The watchlist and collection heroes lose their eyebrow labels too; the collection hero also drops its item count and sort description. Translation keys that became unused were deleted from both locales: 5,824 → 5,808 keys per locale.
- **Header rule has room below it** — the rule under a page header sits 32 px above the tabs, filters or toolbar below it instead of touching them (0 px before).
- **Opaque profile menu** — the navbar profile menu uses a solid popover background (`bg-popover`) instead of 90% opacity (`bg-popover/90`), so page content no longer shows through it.
- **Sharper collection artwork** — each collage tile requests an image width matching its share of a 480 px card, instead of always 128 px, the smallest size, which was upscaled. At DPR 2 on the dev server, a two-title tile's request went from 128 px to the 256–640 px range the server snaps to.

- **Compact admin page headers** — every admin page shows one title, its count and its actions. The eyebrow labels, icons and explanatory paragraphs under titles are gone; the few facts that mattered (the account's email, status and 2FA state on the user page) now sit in a single line under the title.
- **Version status in the admin top bar** — the installed version and the update state live next to the server status and link to the update flow, instead of a card on the dashboard. The dashboard drops the card and its empty space.
- **Breadcrumb only on detail pages** — top-level admin pages no longer repeat their title in the breadcrumb; the breadcrumb shows the path to a specific item (e.g. a user or a collection).
- **Full-width admin content** — the admin shell uses the whole window width instead of a centered column, so the sidebar can collapse without leaving empty side bands.
- **Admin markers toolbar** — the search and filters sit on their own row under the title, with aligned, equal-width controls; "Add marker" is the single primary action in the header.
- **Admin metadata filters** — search, type and sort form one aligned grid; year, match, status and letter filters share a second grid with equal-width fields.
- **Movie and series titles match the other pages** — the library page drops the "collection" kicker, and its title uses the same size as the other page titles (36 px → 60 px at 1440 px; it was `text-3xl` / `sm:text-4xl`), and the reorder button sits beside the title instead of under the library tabs.
- **Dashboard grid** — server resources and library structure sit side by side on desktop (the library card no longer forces a full-width row) and the four KPI tiles form a 2×2 grid on phones instead of four stacked cards.
- **Admin section headers** — the people and metadata lists drop their explanatory paragraphs; the title and count remain.
- **Library toolbar layout** — on desktop, search sits with sort and view controls on the top row, and the Genre, Year, Rating and More filters sit on their own row below it, so the two kinds of control no longer compete for one line.
- **Server logs header** — the live state is shown once, on the Pause/Enable live button, instead of a status badge next to it.
- **Plain-language admin labels** — the audit export is "Export JSON", the curation checks are "Check matches" and "Check files", the database check is "Check database", the worker auto-refresh toggle reads "Refresh automatically", and the derivatives page is "Preview files" with "Unused folders" in place of the maintenance and orphan wording.
- **Duplicate header actions removed** — the updates page keeps one "Check for updates" action instead of a header refresh plus a body check.
- **Explanatory section text removed** — the companies, genres, collections, keywords and media files lists drop their descriptive paragraphs; titles and counts remain.
- **Top-bar app link** — the "App" link is now "Open app", so it says where it goes.
- **Admin people grid** — portrait cards are edge-to-edge, with the name in a separate, evenly padded strip below the photo.
- **Library filters on phones and tablets** — below `lg` every facet (sorting, genre, year, rating, more filters) is a visible chip in one scrolling row, and each chip opens the same filter sheet with its active count. Before, only a single "More filters" button was visible at 375px.
- **Floating plugin buttons are icons on phones** — below `sm` the floating plugin buttons show only their icon, with the label kept for screen readers. At 375px the "Report a bug" button covered the metadata line of a poster card; it now covers a 44px icon.
- **Fewer captions on subtitle and metadata detail pages** — nine section descriptions that repeated their titles were removed, together with their orphaned translation keys, in both locales.
- **Admin pages open on their content** — the large page title is no longer drawn above the page (35 admin pages); it stays for screen readers, and the sidebar marks the current section. The header keeps only the page actions. The count badge and status badge beside the title were removed too, because without the title they read as stray numbers; the section headings already show counts.
- **Admin captions cut** — section descriptions that repeated their title or explained a field were removed: 79 before, 23 now. Warnings, instructions and descriptions of what an action changes were kept. The translation keys they used were deleted from both locales.

- **Admin stat cards show the number and label only** — 17 captions under KPI numbers restated their own labels ("Episode opening markers" under "Intros", "Total files in database" under "All video files", and similar in media, metadata, markers, worker and database). Removed. Status hints stay, such as failed jobs and "need verification". Measured: 17 stat-card captions removed.
- **Admin section captions cut** — 12 explanatory captions under section headers, info panels and the plugin repositories page were removed, for example the profile form, the API key create form, the announcement section and the trickplay regeneration section. Warnings, password rules and data-driven summaries stay. The 27 i18n keys that became unused were deleted, so each locale went from 5,851 to 5,824 keys.
- **Markers toolbar uses one control height** — on desktop the Add marker, Export and Import buttons were 28 px while the search and filter selects were 32 px; all six controls are now 32 px. On phones they are 40 px.
- **Admin top bar names every page** — the breadcrumb showed the section name only on detail pages, so list pages such as Users and Video segments had no visible name. The top bar now shows it on every admin page, and the page body starts with its actions. Measured in the DOM: list pages go from 0 to 1 visible section name.
- **Metadata filter controls share one height and fit phones better** — at 1920 px the status chips were 28 px while the selects and year inputs were 32 px; all ten are now 32 px. At 375 px the year range and the match and status selects sit in pairs, so the filter block takes 3 rows instead of 5.
- **Admin People and metadata grids use eight columns on wide screens** — at 2560 px the grids stopped at six columns (People) and five (metadata), so each poster or portrait was very large. Both now step up to eight at 2xl (1536 px and wider). Measured at 2560 px in Chrome: 8 columns, cards 259–262 px wide.
- **Trickplay libraries are cards in a grid** — each library spread its name to the left edge and its Fill missing and Regenerate all buttons to the right edge, so at 2560 px about 1,400 px separated them. Each library is now a card in a three-column grid on wide screens, with the name above its buttons and long names wrapping. Measured at 2560 px: 723 px cards, buttons 12 px below the name, and a 20 px name line for a long test name.
- **Trickplay library actions look like buttons** — Fill missing and Regenerate all were small outlined pills with no icon, so they read as tags. Fill missing is now the primary button with a plus icon, and Regenerate all is an outlined button with a refresh icon. Both are 32 px tall on desktop, up from 28 px.
- **Library filters sit on one desktop row** — the search box stretched across the toolbar, and the Genre, Year, Rating and More filters sat below it as small chips that looked like status badges. Search is now a fixed 20rem wide, the four filter buttons follow it at the same 40 px height as Sorting, and the sort and view controls sit at the right end. Measured at 2560 px: search 294 px wide, all controls 40 px tall, and no chips row above the results on desktop. Phones keep the scrolling chip row.

- **Person pages fill the screen** — the person page uses the edge-to-edge canvas like the collection and library pages instead of the 1280 px reading column. At a 2000 px viewport the content is 1,872 px wide (was 1,216 px), and the filmography posters shrink from about 364 px to 174 px because the grid now steps up to six and eight columns on wide screens.

- **Details pages fill the screen** — the details header, plot, history, cast and similar-titles rows use the edge-to-edge canvas instead of the 1280 px reading column, so they line up with the library and collection pages. At a 2000 px viewport the content is 1,872 px wide (was 1,216 px); the skeleton uses the same width, so the page does not jump when it loads.

- **Details hero shows the essentials** — the hero keeps the title, year and genre chips, the actions and the plot. Directors, companies, keywords, media specifications, providers and rating sources moved into a full-width "Details" section under the hero, with the same heading style as History and Cast. The hero fills the viewport height (100svh) and starts near the top of the screen, and it grows on wide screens (poster 384 → 512 px on 2xl, text column 672 → 896 px on 2xl, shell 1,280 → 1,440 px). The plot text goes from 14 px to 16 px, and to 18 px from `lg`. The metadata starts below the first screen, as a two-column grid with keywords across the full width.

- **Poster rows match the library grid** — the "Popular now" and "Featured hits" carousels step up to eight posters per row at 2xl (1536 px and wider), the same as `/movies` and `/series`. At a 2000 px viewport a poster was 307 px wide (six per row) and is now 235 px (eight per row).
- **Dashboard hero text scales on 2xl** — at a 2000 px viewport the title grows from 60 px to 72 px, the plot from 18 px to 20 px and the plot column from 672 px to 768 px, so the text block fills the wide hero instead of looking small beside the backdrop. Smaller widths are unchanged.
- **Details hero text scales on 2xl** — the same step as the dashboard hero: at a 2000 px viewport the title grows from 60 px to 72 px, the plot from 18 px to 20 px and the plot column from 768 px to 854 px. Smaller widths are unchanged.
- **Collection artwork starts under the navbar** — the collection page added the full page top padding (112 px at 2000 px) above its hero, leaving a gap under the navbar. The hero now starts directly below the navbar (61 px, the navbar height), and the loading skeleton uses the same offset so the page does not jump when it loads.
- **Collection page fills the wide canvas** — the first title opens as a large card: an 18 rem poster beside its overview, which at a 2000 px viewport is 768 px wide (it was capped at 672 px inside a 1624 px column, leaving the right side empty). The remaining titles form a 16:9 grid that goes from one column to five at 2xl, so at 2000 px a 6-title collection shows as one featured row plus one row of five cards instead of six stacked rows of 208 px posters. Each card shows its place in the order; a title without a backdrop falls back to its poster.
- **Collections heading names what the page lists** — the collections page heading changes from "Your collections" to "Collections" (PL: "Twoje kolekcje" → "Kolekcje"). The page shows the collections the server builds, not ones the user made, and the section below already says "All collections".
- **Continue-watching cards are smaller on wide screens** — the landscape cards took a third of the row from `lg` up, about 620 px each at 2000 px. They now take a third from `lg`, a quarter from `xl` and a fifth at 2xl, so a card is 360 px at 2000 px. The image request width follows the card width (420 px → 20vw) instead of always asking for 420 px.

### Fixes

- **Two-factor page has one main landmark** — the setup and backup-code flow rendered a second `<main>` inside the account layout's `<main>`, which screen readers announce as two main regions. It is now a `div`.
- **Details title no longer collides with the original title** — the italic original title was pulled up with `-mt-3`, so its line sat inside the descenders of the title (`y`, `g`). The margin is removed and the header's 20 px gap applies: the gap between the title box and the original title goes from −12 px to 20 px (CSS, desktop and mobile).

### Features

- **Settings are separate pages** — `/settings` is split into `/settings/profile`, `/settings/general`, `/settings/playback` and `/settings/danger`. A section list sits beside the content on desktop and above it on phones, and the search narrows that list to matching sections instead of hiding parts of one long page. `/settings` redirects to profile. The "What's new" links to the player and view/notification settings point at the matching section page. Each section keeps its own save button, as before.
- **Library images** — the library editor uploads, replaces and removes an image for each library, and the desktop navigation and mobile library list show it with the library name's initials as the fallback. The server preserves the source aspect ratio, so the tile shape and cropping stay a UI decision and can change to 16:9 or anything else without a server change.
- **Schema-only plugin slots** — slot contributions carrying a declarative schema now render as host components in dashboard sections and other inline slots, without a custom-element bundle. Actions and custom elements keep their existing rendering.
- **Plugin contributions panel** — the plugin detail page shows what the manifest declares and what the plugin registered (routes, events, jobs, operations, providers, services, hooks and access policies), with storage and HTTP quota use and the HTTP window reset. The view is read-only and never shows configuration values or secrets.
- **Plugin consent hooks** — `useAdminPluginGrant(id)` loads the server's consent view and exposes approve/revoke mutations that invalidate the grant, the admin plugin list and the public plugin status list. Refusals and failures are translated from the server's stable codes.
- **Watch-together plugin slots and player bridge** — plugins can contribute `player-overlay` (above the video, clicks pass through everywhere except the plugin surface) and `player-controls` (in the footer next to `player-footer`). Their custom elements receive live session, paused, rate, volume and buffered values, can subscribe with `onPlayerState()`, and can drive playback through `play()`, `pause()`, `seek()`, `setRate()` and `setVolume()` — all forwarded to the existing player controller.
- **Admin media list uses projected track counts** — the list asks the server for `audioStreamCount` and `subtitleCount` instead of the audio-stream and subtitle arrays. Cards show the same counts and titles with the same labels, while the server no longer hydrates track rows just for a total: **50 rows 93,641 → 5,641 B**, **500 rows 936,891 → 56,891 B** (−94%).
- **Details and cards follow server actions** — the details hero, version/season footers and title menus render `play`, `download`, `edit`, `refresh`, `identify` and `manage` from the details-view policy; refused actions are disabled or hidden with a translated reason instead of being inferred from `user.role`. Card and file menus use the viewer's `metadata.edit`, `metadata.refresh` and `media.manage` permissions where no per-item action exists, so a role change no longer silently grants tools in the browser.
- **Server-owned viewer bootstrapping** — the shell loads `/bootstrap` once through a shared viewer query and reads session, permissions, capabilities, navigation and setup state from it. Admin access now comes from the server's `admin.access` permission instead of the `user.role` string, so permission changes no longer need a client-side rule change.
- **Realtime events replay after a reconnect** — the shell remembers the last sequence per profile, asks the server for missed events on reconnect and applies them once and in order. An unrecoverable gap refreshes the affected queries instead of leaving stale data; the quiet resync pill is informational rather than a toast.
- **Why-this recommendations** — Discover cards explain the server's recommendation reason (a watched seed, genre, keyword or credit) in an accessible dialog. No score is computed in the browser.
- **New in 7 days** — the library toolbar and the notifications menu open the server `addedFrom` filter with the count coming from the page envelope.
- **Provider rating sources** — details show each rating source the server supplies (label, value, votes and link) instead of only one aggregate, with the aggregate as fallback.
- **Lightweight library filters** — the toolbar keeps Search, Genre, Year, a decimal Rating range and sorting visible; decade, resolution, languages, duration, watch status, my rating, A–Z and grouping live behind one "More filters" panel with an active count. Every filter remains URL-backed and removable as a chip.
- **Last sorting and library order** — each profile remembers the last library sort and can reorder its movie and series libraries from settings, next to the existing header control.
- **Watched seasons and new-content badges** — season buttons show watched/total counts and a check when complete; cards mark new titles and series with newly added episodes using the server window.
- **Duplicate copies collapse into one version** — identical files on two mounted roots show one playable version with a "2 copies" badge and both folders, instead of two identical cards.
- **Tabbed player settings** — playback, audio/subtitles, display and behavior are separate tabs in one accessible dialog/sheet, so the panel no longer becomes a single long scroll.
- **New brand palette** — the primary accent is now `oklch(0.8573 0.2053 149.81)` in the dark theme, with a darker same-hue tint for AA text in light mode. Neutral surfaces, sidebar, accents, borders and charts were rebuilt around neutral black/grey surfaces so the green reads as an accent instead of tinting the whole UI.
- **Admin editors are pages, not dialogs** — creating libraries, users, profiles, API keys, markers, plugin uploads/repositories and the metadata merge/split/artwork flows use the shared full-page editor shell with a sticky summary/action bar. Read-only details (library health, ignored assets, live sessions, worker operations) are inline panels. Dialogs are reserved for short confirmations, enforced by a test.
- **New brand palette** — the primary accent is now `oklch(0.8573 0.2053 149.81)` in the dark theme, with a darker same-hue tint for AA text in light mode. Neutral surfaces, sidebar, accents, borders and charts were rebuilt around neutral black/grey surfaces so the green reads as an accent instead of tinting the whole UI.
- **Admin editors are pages, not dialogs** — creating libraries, users, profiles, API keys, markers, plugin uploads/repositories and the metadata merge/split/artwork flows now use the shared full-page editor shell with a sticky summary/action bar. Read-only details (library health, ignored assets, live sessions, worker operations) are inline panels. Dialogs are reserved for short confirmations, enforced by a test.
- **One review queue** — the Curation page, now "Review queue", lists everything that needs a look: files a scan could not ingest, suspect metadata matches and FFmpeg decode errors, with a source filter. It runs the match audit and the decode check and shows their findings when they finish; any finding can be ignored or restored, and a no-match file can search the providers for candidates. The per-library findings page, the media page's audit tab and the libraries page's error-check panel are gone; a library card's "show findings" opens the queue filtered to that library, and "check errors" queues a decode check for it.
- **Curation and merge/split admin tools** — a new Curation page lists scan findings with server paging and filters, bulk match with dry-run preview, block/unblock and manual import. Metadata details gain merge and split dialogs with preview counts, conflicts and remapped paths before writing.
- **Local videos admin type** — the library create/edit forms offer the server's `local_videos` type with an explanatory note, filter and card treatment, while movie and series libraries are unchanged.
- **Restore preview, path remap and offsite targets** — backup cards preview the manifest, row counts, migration direction, disk space and stream block before restoring, with editable path mappings. The database page also lists redacted offsite targets with test and run actions.
- **Bootstrap-driven guards and navigation** — setup routing, protected layouts, the live auth guard and the setup wizard all read the same bootstrap entry; setup redirection no longer trusts a browser flag. Navbar, user sidebar and admin sidebar entries follow the server's `navigation` ids and the session's permissions, with route ids mapped to the existing URLs.
- **Watchlist filters, sorting and paging are server-owned** — search, type, sort and page live in the URL, so reloading or following a back link restores the exact view. The list, the item count and the movie/series breakdown all come from server page envelopes instead of a downloaded subset.
- **Universal server search** — the search page now calls one paginated `GET /search` with `q`, `types`, `page`, `limit` and projected card fields. Result kinds (movies, shows, people, collections, genres, keywords, companies) are URL filters, paging comes from the server envelope, and the external plugin catalog stays a separate opt-in section.
- **Server-owned admin actions** — user management, plugin install/configure/enable/uninstall, update install/rollback/cancel and download delete controls now follow the `allowed` and `reason` decisions on their server DTOs. A refused control is disabled and shows why (self or last admin, pinned or incompatible plugin, active streams, unavailable update or retry) instead of being guessed from a client-side role or job state.
- **Permission-gated metadata and media bulk actions** — refresh and delete controls on both admin lists follow the viewer's `metadata.edit`, `metadata.delete` and `media.manage` permissions; the existing bulk flows are unchanged.
- **Profile policies replace the kids flag** — profile create, settings, setup and admin forms pick one administrator-defined policy, or none, instead of a kids switch and separate ceiling and block fields. A new admin page, _Profile policies_, creates policies empty or from a template and edits every rule in a form built from the server's rule definitions, so plugin rules appear without a website release. Leaving a switch-locked profile asks for the target's PIN unless the target uses the same policy. The new refusal codes, including `profile.switch_locked` and `auth.admin_profile_restricted`, show translated messages, and a switch-locked profile on an administrator account no longer sees admin links.
- **Announcement settings** — administrators can configure a dismissible announcement with a link, and the web app shows it until a newer revision replaces it.
- **Notification delivery preferences** — profiles can pick notification categories and quiet hours, and administrators can configure channel delivery and limits.
- **Continue Watching sorting and pins** — the dashboard can sort Continue Watching by last played, title or addition date, pin titles to the top and keep paused rows with a restore action.
- **Title history on details** — a title's details page lists its recorded viewing days and lets a viewer add or remove a viewing with its date.
- **Watch-history export** — the History page offers a CSV or JSON export of the active profile's history with optional date bounds.
- **Downloads manager** — downloaded items are grouped by series and support multi-selection, with a preview of automatic cleanup and controls to pin individual downloads.
- **Smart download plans** — details and Downloads display the server's FIFO smart-download plan for a series' unwatched episodes.
- **Player seek and display controls** — the player offers configurable seek steps, paused frame stepping, a saved aspect mode and a source frame-rate readout with a judder hint.
- **Chapters in the player** — chapter ticks and the current chapter appear on the playbar, previous/next chapter buttons jump between them, and a drawer lists every chapter with an optional thumbnail every 5, 10 or 30 seconds (or off). Files without chapters keep the previous bar.
- **Scrub previews and TV remote seek** — the playbar offers filmstrip, single-frame, prefetch-nearby and pause-while-scrubbing preview modes with bounded prefetch and cancellation. TV D-pad left/right can seek 10/30/60 seconds or one chapter, independently of the keyboard seek step.
- **Configurable time labels** — the playbar's elapsed/remaining/total/end slots can be chosen per profile, with screen-reader labels and the previous layout as default.
- **Subtitle behavior** — subtitles can turn on when audio is muted and return when it is unmuted, and cues honour right-to-left text and script font fallbacks.
- **Audio language mode and subtitle delay** — settings offer a tri-state audio preference (profile language, original track or pinned per title), and the player saves a subtitle delay for one file or a whole series with reset, optimistic updates and the existing audio-delay styling.
- **Details view preferences** — profiles can choose which details sections to show and the order of the metadata lines, including a spoiler-free option that hides summaries and episode synopses until revealed.
- **Display preferences and onboarding** — profiles can set interface scale, an accent palette, image resolution with local blur and a quality limit; the first-run wizard now includes a create-profile step, and user settings have a search field.
- **Season progress shortcut** — a season menu action marks episodes up to the last watched one, with a `w` keyboard shortcut.
- **Player accessibility** — player controls expose labels and live announcements so they can be used with a keyboard and screen reader.
- **Player audio delay and subtitle styling** — a manual audio delay can be set in player settings, subtitles can be given a font, outline and scale, and raw ASS subtitles are confirmed before selection.
- **Track flag badges** — audio-described, commentary and flagged subtitle tracks are labelled in the track selector and on details specs.
- **Up-next queue, session position, neighbors and series progress** — the player shows the server's up-next queue and the current session's position in it, while the details page offers previous/next episode controls and a series progress summary.
- **Upcoming calendar and random pick** — Discover has an upcoming calendar page and a random unwatched pick from the palette or Discover.
- **Remote-access diagnostics** — a settings panel shows the server's remote-access diagnostics with stable, translated check results.
- **Library view defaults and order** — each profile keeps its library view and filter defaults and its own library order without changing server data.
- **Configurable home rows and command palette** — profiles choose which rows appear on the home screen, and a keyboard command palette opens server-backed actions.
- **Older-browser support** — the supported baseline is documented (Chrome/Edge 120+, Firefox 121+, Safari 17+, Android TV WebView 120+), with ES2023 compatibility helpers and an `Intl.Segmenter` fallback. The API base is now absolute, keeping the `/api` prefix for both API and image URLs.
- **Server-driven lists and settings** — title browse uses a server-side cursor for deep pages, insights show a null previous period for all-time ranges, the orphan-purge operation shows progress, and notification and update-history retention are configurable in settings.

### UI

- **One page layout system: browse canvas vs. reading shell** — public browsing pages (home, libraries, search, discovery, watchlist, collections, companies, upcoming, My ReelVault) now use the full-width `.cinema-canvas` with the navbar and shelves sharing the same gutters; details, person pages, account settings, admin editors and forms stay on the centered `.cinema-shell`. Body copy keeps its 45–75 character measure inside the wide canvas, and `.poster-shelf` adds columns at `2xl` instead of stretching posters. The rule is documented in `docs/layout.md`.
- **One `PageHeader` for every public page** — collections, companies, discovery, upcoming and My ReelVault now use the same kicker/title/description/border/spacing as search and libraries, instead of four hand-built header variants.
- **Readable library path editor** — each source path is now a full-width row with its directory, folder picker and delete action on one line, and four visibly labelled mode controls (metadata, trickplay, previews, subtitles) underneath. Long trigger labels were shortened to the values users pick; the full explanations stay in the menu, so nothing is cut off at `sm`/`lg`.
- **Admin settings speak the product language** — all 174 server settings have localized labels and descriptions, every enum shows readable options, and the raw dotted key moved from a visible badge to the label tooltip. Unknown future keys fall back to a humanized label instead of a wire name.
- **Notification center translates every server template** — library-change digests, new-episode digests, delivery-window summaries and backup alerts now render localized titles and bodies with counts and samples; unknown `notification.*` keys fall back to the notification type or a generic "Notification" instead of the raw code.
- **Less decorative motion** — route-level cross-fades and poster morphs are off, and detail sections, shelves, poster cards and account lists no longer fade/slide in one by one. Only in-place tab, filter and watchlist-type changes keep their transitions.
- **Shared controls on more pages** — watchlist, media files and downloads use the shared `SearchInput`; downloads use `SimplePagination`; plugin catalog, identify and reassign use `AdminBackLink`/`AdminPageHeader`; pagination, spinner, breadcrumb, sidebar and toast close labels are localized.
- **One z-index ladder and one focus recipe** — `--z-*` tokens now name every global layer (sticky, floating, toolbar, nav, banner, overlay, modal, toast, boot/progress) and replace the ad-hoc `z-30/40/50/60/9999/10000` values across chrome, dialogs, sheets, drawers, selects and the admin shell. `--focus-ring-*` tokens drive one 3 px outline for every control instead of mixing per-component rings with the global outline; TV mode uses the same tokens.
- **Remaining custom headers migrated** — media files, taxonomy pages, person profiles and both details titles now use `PageHeader` (`surface`, `contained`, `media` and `bordered` variants) instead of hand-built kicker/h1/copy stacks. The details page still renders one `h1` per visible breakpoint, and taxonomy keeps its logo slot.
- **One watchlist action** — details and the dashboard hero now share `WatchlistButton`; the labeled heart and the compact plus/check use the same mutation, toast, pending spinner and accessible name. The poster bookmark remains a read-only status indicator.
- **One search field everywhere** — `AdminSearch`, user settings search, curation and progress-transfer now use `SearchInput`; the admin variant only changes the icon tone and hides the clear button. No page keeps its own input-group/leading-icon copy.
- **Shared surface variants** — `Card` gains `muted` and `danger` tones alongside `accent`/`padding="none"`. Person sidebar/stats, provider candidates, media-file cards, My ReelVault download rows, smart-download/auto-delete panels, download controls, profile-policy cards and curation results now use it instead of one-off bordered boxes.
- **One dialog primitive** — `FullscreenDialog` is gone. Its three users (player audio/subtitles, avatar picker, Wrapped) now render `DialogContent` with `mobile="panel"` and a `size`; the shared `DialogHeader`/`DialogTitle`/`DialogDescription` replace the duplicate components, and the unused custom footer is deleted. All other dialogs now use the same `size` map instead of hardcoded `sm:max-w-*`.
- **More shared surfaces** — dashboard server resources, storage breakdown, database backup rows, smart/auto-delete download panels, download controls, curation results, profile-policy cards and the Wrapped stat tiles use `Card`/`WrappedPanel`; worker history, pools, activity and trigger panels use `AppEmptyState` instead of four dashed empty boxes.
- **Insights period switch uses Tabs** — the hand-rolled range buttons are now `Tabs variant="boxed"`, matching the shared segmented-control primitive.
- **One selectable card** — reassign search results, merge candidates, remote playback sessions, setup plugin choices, profile avatar seeds and the collection sort card now use `SelectableCard` (button semantics + `Card selected/interactive`; `data-sort-mode` is forwarded), while season/offline quality choices use `SelectableLabelCard` so the radio remains the real control.
- **Shared auth card and page shell** — login, register and the quick-connect pages use `AuthPageShell` (`backdrop`, `topSlot`, `width`) plus `AuthCard`/`AuthIconTile` for the outer frame, card surface, centered header and primary icon tile.
- **Quick Connect has one pair panel and one redeem form** — the login and quick-connect routes share `QuickConnectPairPanel` (QR, code, countdown, waiting/expired state) and `QuickConnectRedeemForm` (code entry, submit, route switch, optional footer); only their hooks and success callbacks stay route-specific.
- **One preference row and one diagnostic tile** — settings toggles, dashboard-row order, details-section visibility and plugin UI switches share `PreferenceRow`; dashboard/server diagnostics share `AdminStatTile` instead of seven copies of the same bordered label/value box.
- **One worker card shell** — scheduled tasks, running operations and queue cards use `WorkerCard` for the shared border, padding, hover and active-ring treatment; only their contents stay task-specific.
- **Remaining one-off surfaces moved to shared primitives** — installed and catalog plugin cards, API-key rows and history posters use `Card` (with `padding="compact"` for simple cards); the update history reuses `StatusBadge` with an optional icon; the weekly day picker uses `ToggleGroup`; trickplay regeneration and local reassignment use `SearchInput`.
- **Dense card variants and a second surface audit** — `Card` gains `padding="dense"`/`"roomy"`, `size="xs"` and a `success` tone so small tiles no longer hand-roll borders. Analytics recent plays and leaderboard, ended live sessions, backup targets, remote-access checks, curated match/import previews, metadata ratings/providers, media-file scan/diagnostics/streams/subtitles/metadata, the 2FA QR panel, downloads bulk failures, the watchlist tip, details series progress, setup library creation, profile library order, the sidebar profile card, quick-connect hub/authorize/generate/QR/instruction panels, plugin changelogs, task-trigger/payload boxes and progress-transfer previews now use `Card` and the shared `PreferenceRow`/`AdminStatTile` surfaces.
- **Horizontal cards and the player audit** — `Card orientation="horizontal"` now covers audit/device/provider/collection/trickplay/metadata rows that previously hand-rolled the same border, and the download card surface is a `Card` too. The analytics period picker uses the shared `Tabs`, and the two static subtitle panels in the player use `Card`; overlays, diagnostics, drawers, skeletons, alerts, code blocks and the logs fullscreen workspace stay custom by design.
- **Shared tables and status badges** — settings preview, ended live sessions and trickplay artifacts use the `Table` primitives, and the dashboard worker queue uses `StatusBadge` with the existing localized worker labels. The bespoke worker operation card stays custom because its animated running dot and icon-bearing statuses cannot be expressed by the current `StatusBadge` API.
- **One settings save footer** — profile, general and playback preference forms share `SettingsFormFooter`, so save/reset actions sit on the same right-aligned border-top row instead of drifting between left and right.
- **Account pages keep their header while loading or failing** — Security, Settings, History and Insights now render `UserPageHeader` first and swap only the content area to `AppLoadingState`, `AppEmptyState` or `AppErrorState`; history and insights skeletons no longer draw a second fake header.
- **Admin status labels are localized** — dashboard worker jobs use `getWorkerMeta`/`labels` instead of raw operation types and statuses; trickplay migration results map `moved`, `skipped`, `dry-run` and `failed`, and ignored-asset reasons pass through the runtime translation map instead of printing wire values.
- **One admin bulk-action pattern** — media, people, metadata, curation and subtitles use `AdminSelectionBar` and `AdminSelectAll` instead of five near-copies with different borders, padding, clear-button order and checkbox markup. The select-all box also supports the indeterminate state.
- **One filter-chip pattern** — worker history, worker pools, scheduled tasks and operation history use the shared `FilterChips` (pressable chips with optional mono counts) and `SearchInput`; the old raw button rows and hand-built leading-icon inputs are gone.
- **Empty states tell the same story everywhere** — dashboard widgets, trickplay, metadata providers/ratings, merge, library cards and collection providers now use `AppEmptyState` instead of three separate dashed/plain/borderless dialects.
- **Downloads share one card shell** — ready, active and failed downloads use `DownloadCardSurface` with the same `rounded-xl`, padding and border scale; only the semantic tone (ready/active/failed) changes.
- **Insights uses one card system** — watch time, top genre, summary, activity, heatmap, genres and top content now all use `Card`; card padding is explicit through the new `padding="none"` variant for composed grids, and duration labels use the shared localized formatter instead of raw `Xh Ym` strings.
- **Translated plugin capability failures** — quota, contribution, outbound-host, profile-policy and playback-authorizer refusals now show localized explanations with their values instead of raw codes in the plugin admin.
- **Plugin permissions and consent panel** — the installed plugin settings page now lists each declared capability with a short explanation and a link to the capability reference, the manifest's permission reasons, the consent status, hash match and approver details. Approve and revoke are confirmed and follow the server's action decisions; a failed v2 plugin explains that it needs approval, and the panel makes clear that plugins are trusted in-process code whose permissions are least-privilege consent, not a sandbox.
- **Media-file assignment on its own page** — "Change assignment" on a media audit suspect card now opens `/admin/media/<id>/reassign`, a full-width page with the TMDB and library tabs instead of a dialog. The page loads the file by id, shows a back link to the file and returns there after a successful reassign. The dialog opened from the other file cards and from the file detail header/sidebar keeps the same flow, backed by one shared panel and the same reassign payload builders; the scrollable result boxes are kept only in the dialog. No final confirmation dialog existed in this flow, so none was retained.
- **Facet counts in library filters** — genre, year, watch-status and rating options in the library toolbar show counts returned by the server's facet endpoint. The counts follow the active filters and the current library, are cached per filter set, and leave options without a bucket unnumbered.
- **Watchlist sort menu** — "Recently added", "Recently updated", "Title A–Z", "Year" and "Release date" all sort on the server, so the chosen order survives a reload or a shared link without downloading the list. The sort control and posters keep their existing design.
- **Search result types and pager** — a multi-select row filters server results by kind, and previous/next plus page-jump controls use the server page envelope. Cards render the `imagePath`, `title`, `subtitle` and `year` sent by the server, with the same poster and badge layouts as before.
- **One-season shows skip the season picker** — a title with exactly one regular season now lists its episodes directly under "Episodes" instead of offering a one-item season tab. Specials (season 0) keep their own separate section, and shows with several seasons keep the existing season selector unchanged.
- **Policy badges** — the profile picker shows each profile's policy name, and both navbar menus show the active policy with what it limits (ratings, playback, downloads, new profiles). The allowed-ratings editor offers the catalog's ratings with title counts, "up to" shortcuts for known scales and free entry for any other rating.
- **Announcement banner** — a dismissible announcement renders in the page header, with an editor in admin settings; dismissal follows the announcement revision.
- **Details badges and layout** — details pages show probed HDR and audio-format badges with stream bitrates, and profiles can reorder or hide sections and metadata lines. Spoiler-free mode masks summaries and episode synopses until revealed.
- **Continue Watching cards** — cards show pin state and a separate paused section with a restore action; sorting and pin controls sit with the dashboard row.
- **Downloads layout** — the Downloads page groups items by series with selection controls, an auto-delete preview and pinned state on completed cards.
- **Player controls** — the playbar shows source frame rate with a judder hint, the settings menu keeps the chosen aspect mode, and seek and subtitle controls are reachable and labelled for keyboard and screen-reader users.
- **Watch status on posters** — a check badge next to the watchlist bookmark marks titles you have watched, and a thin bar along the bottom edge shows how far you are into a started one. A series is marked watched only once every episode is. One request loads the status of every card on a page.
- **Update check failures are visible** — the version cards show "Update check failed" instead of "Up to date" when the server has no release data, along with the last check time and translated update errors in the history.
- **Library menu in the navbar** — hovering "Movies" or "Series" on desktop opens a menu with every library of that type; the mobile menu lists them under the same entries.
- **Redesigned library page** — a compact header (kind, library name as the page `h1`, a tab row when there are several libraries of the type) replaces the full-height hero and its previous/next-library and genre-mode arrows.
- **Sticky filter toolbar** — search, one popover per filter (genre, year, duration, watch status, my rating, A–Z), sort with a direction toggle, removable chips for active filters and the result count stay pinned under the navbar while scrolling. Genres are now a multi-select filter instead of the genre carousel. Below `lg` the same filters open in a bottom sheet with a "Show results" button.
- **The A–Z letter filter moved into the toolbar** — the fixed letter rail on the right edge and the floating library card in the bottom-right corner are gone. They overlapped each other and the plugin widgets, and the rail did not exist on mobile.
- **Readable genre chips on posters** — each poster shows its first genre as text plus a "+N" count, instead of up to three stacked icon-only chips whose names only appeared on hover. Hovering or focusing a poster replaces the "+N" with the remaining genres stacked underneath, each linking to its genre page.
- **Library grid uses the shared poster shelf** — six columns on wide screens like Watchlist, Discover and Search (five before). The loading skeleton matches the new header and grid, so content no longer jumps on load.
- **One active style across the navbar** — the top row, bottom bar and mobile menu use the same primary tint for the current page. The navbar content now sits in the same max-width container as the pages.
- **Better visibility** — the footer tagline, copyright and logo are readable (they were 10–20% opacity). Selected text is legible in light mode. Keyboard focus rings on buttons are full strength. `xs` badges use 12 px text instead of 10 px. Running jobs use the info colour instead of the same green as completed ones.
- **Toasts moved to the bottom-right** so they no longer cover the navbar buttons. The offline banner sits above the phone bottom bar instead of covering it.
- **Consistent empty, loading and error states** on Discover, Search, Person, the dashboard hero, admin analytics, Insights and History.
- **Library menu shows the mockup layout** — the hover panel lists each library with its initials tile and marks the open one, next to a quick-access column (Continue watching, Recently added, Unwatched, Most popular) that opens the library with that filter or sort applied, even when it is already open.
- **Account menu inside the mobile menu** — below `xl` the profile, account pages, plugin entries and log out sit directly in the side menu instead of a dropdown nested inside it.
- **Navbar is solid and readable** — the top bar, phone bottom bar and library toolbar have an opaque, blurred background, so posters no longer show through. Inactive navbar links use near-white text instead of the muted grey.
- **One rating chip** (`RatingBadge`) on cards, posters, the details hero, the dashboard hero and collection timelines — a dark chip with a gold star. It replaces white-on-green and other variants and is readable over any image. The dashboard hero now shows the rounded score (it printed the raw value).
- **Thumbs down, thumbs up and heart** replace the three face icons for "Your rating", the way streaming services label "not for me", "I like it" and "love it". The chosen option is filled.
- **Navbar search** looks like a search field with a proper keyboard-shortcut chip (shadcn `Kbd`).
- **Dashboard rows match the library grid** — shelves are titled with the shared section heading ("Continue watching", "Recommended for you", "Most watched", "New movies", "New TV shows" with a "See all" link) instead of giant two-line uppercase titles with gradient text. Posters are the same size as in the library grid, and "Continue watching" cards fill a third of the row instead of a fixed 320 px. The hero keeps the full-screen width, and "Add to My list" is an icon button next to Watch and Details that switches between plus and check.
- **Search page matches the library page** — same header, the same sticky search bar under the navbar, and title results rendered as regular poster cards (year, rating, genre, actions) via one extra request for card data.
- **Shared page building blocks** — `PageHeader`, `PageToolbar`, `SearchInput`, `SectionHeading`, `PosterRow` and `RatingBadge` replace per-page copies. Details, person, collections, companies, taxonomy, discovery, watchlist, media files and the profile pages now use the shared page container, section headings, badges and empty/loading/error states.
- **Readability and accessibility pass** across web and profile pages — no text below the muted-text contrast (`/30`–`/60` opacity text removed), theme colours instead of fixed amber/purple/emerald that failed in light mode, no decorative zero-padded counters or pulsing dots, a single `h1` per page (the footer watermark was a second one) and no skipped heading levels. Episode and card actions are visible on touch screens.
- "My list" naming is consistent in Polish and English (no more "Usuń z watchlist").

### Performance

- **Realtime frames stop duplicating their payload** — the socket handshake opts into compact envelopes and the client keeps reading `data` / `timestamp`, so a typical notification frame drops from 357 to 202 bytes and a 2 KB notification from 4,371 to 2,209 bytes. Reconnect and replay keep working with the same sequence cursor.

- **Watchlist paging** — the page now issues one hydrated request per view instead of downloading up to 20 pages (10,000 titles) for local filtering. Two small count-only requests replace the old derived sidebar totals, so a list of 500 titles or fewer goes from 1 request to 3, and a 10,000-title list from 20 requests to 3. Browsing a later page costs one additional request.
- **Search paging** — one `/search` request per view replaces the old global search plus a follow-up poster-card request (2 → 1). A query or type change still costs one request, and browsing another page adds one; no full result list is downloaded for local slicing.
- **Image constants no longer pull the SDK schema barrel** — `IMAGE_SUPPORTED_WIDTHS`/`QUALITIES` come from the deep `@reelvault/sdk/common/images` entry; the shared 246 KB chunk disappears and pages ship roughly **46 KB less Brotli JS**.
- **Projected composite views** — Discover now asks for only the poster-card and hero fields, the details view asks for the fields the screen reads and skips the lazy similar/collection sections, and the admin media list asks for `library.name` instead of the whole library row. The same six Discover sections and the existing viewport-gated related queries are kept.
- **Service-worker registration no longer blocks HTML parsing** — the injected `/registerSW.js` now carries `defer`; registration still waits for `load`, but the parser no longer stops on it.
- **The error-message catalog loads only on a failure** — bulk-download results, plugin element loads and plugin schema requests now import the ~21 KB Brotli catalog when they actually need a translated error. It no longer rides along with the first page's JS on any view.
- **Empty plugin slots no longer load the plugin surface** — the floating overlay mounts only when the manifest lists a contribution for that slot, so pages without overlay plugins skip the plugin slot host, surface renderer and their menu/tab chunks.
- **Live-activity reasons no longer load the whole error catalog** — the maintenance warning and ended-session reasons use a small catalog of their own, which the full error catalog still spreads in, so wording and fallbacks stay identical. `/admin/analytics` goes from **385 → 365 KB** initial Brotli JS and **188 → 186** requests.
- **Admin catalog grid uses a projected metadata list** — the list asks only for the title, type, year, rating, match-confidence, translation-fallback and poster fields its cards render, and the route prefetch now shares the mounted list's query key instead of fetching an unfiltered second page. On the 819 MB catalog the metadata view goes from **45,334 → 9,429 B** and **10 → 9** API requests.
- **Library grid prefetch reuses the mounted query** — the route prefetch and the grid now send the same explicit filter defaults, so `/movies` and `/series` no longer fetch page 1 twice; on `/movies` API traffic drops from **28,396 → 20,213 B** and **15 → 14** requests.
- **Admin dashboard reads libraries from its composite response** — the header and storage card use the libraries already carried by `dashboard-view` instead of firing a second full `/libraries` list; the view goes from **30,122 → 21,101 B** and **9 → 8** API requests.
- **Confirmation dialogs no longer ride in the initial shell** — `ConfirmAction` and `UnsavedChangesDialog` load their shadcn/Base UI alert-dialog stack on demand, and the always-mounted "what's new" dialog now loads its dialog chunk only when a release actually changes. Eager JS drops from **757,120 → 610,329 B** raw (−146,791 B, −19.4%) and the eager script count from **20 → 15**. `ui-base` (96,155 B), `ui-alert-dialog` (38,031 B), `ui-dialog` (3,762 B), `createLucideIcon` (3,127 B) and a 960 B shared chunk leave the preload graph; `ui-button` (9,583 B) stays eager for the contract-mismatch and offline screens. Lazy-loading only the two confirmation components moved the needle by 297 B — the always-mounted "what's new" dialog was the actual blocker.
- **Idle admin pollers stop instead of spinning** — the resources, cache-stats, ended-live-session and log-file queries now use the shared `pollWhile` gate. Their existing active intervals (15 s / 30 s / 15 s / 60 s) and three-failure cutoff are unchanged; when there is nothing to report (monitoring off or no samples, empty caches, no ended sessions, no log files) they stop. Across the four views that is **11 idle requests/min → 0** (4 → 0, 2 → 0, 4 → 0, 1 → 0 per poller). The logs view also stops its file-list poll when auto-refresh is off or fullscreen is open, while its existing 3 s log poll keeps that gate unchanged.
- **Admin refresh hooks no longer ride along with every poster card** — card and details-page refresh/force-artwork actions now load the shared per-title refresh module on click. `use-admin-metadata` (10,227 B raw) and `use-admin-jobs` (8,936 B raw) leave the static import graph of library and details routes: their static chunk closure drops from **121 → 114 chunks** and **436,604 → 427,527 B gzip** on `/movies`/`/series` (−9,077 B) and from **119 → 111 chunks** and **380,760 → 371,389 B gzip** on `/details/$id` (−9,371 B), **18,448 B gzip combined**. The `library-view` output chunk itself is unchanged at 323,482 B raw / 81,280 B gzip — the win is in chunks that are no longer preloaded. Every refresh action, toast and invalidation is preserved.
- **Plugin mutations invalidate only the caches they change** — catalog install/uninstall now marks the catalog, installed admin list, public plugin list and UI manifest stale (**8 → 4** key factories), while enable/disable/reload/pin/CSP mark only the installed list, public list and manifest (**8 → 3**). `reloadPlugins` stays domain-wide. On the plugins page the mounted list and catalog queries still refetch, so the measured request reduction for these interactions is **0**; the change avoids stale-marking repositories, provider search and pre-roll caches that those actions do not touch.

### Performance benchmarks

Measured against a local 1.4.0 development server with a 10-title seeded catalog; response bytes from `curl` (JSON as sent, before client parsing). Discover uses `limit=12` with all six sections; details view is one movie with one file and one series with two seasons of ten episodes.

| Response                                 | Before    | After     | Change        |
| ---------------------------------------- | --------- | --------- | ------------- |
| `GET /v1/discover?limit=12`              | 60,004 B  | 22,252 B  | 62.9% smaller |
| `GET /v1/metadata/<movie>/details-view`  | 9,474 B   | 4,700 B   | 50.4% smaller |
| `GET /v1/metadata/<series>/details-view` | 141,079 B | 115,879 B | 17.9% smaller |

Initial page load against the local release server and large catalog (Chrome, 1440×900, cache disabled, Brotli transfer sizes, `networkidle` + 400 ms):

| View               | Initial JS   | Requests  | LCP          |
| ------------------ | ------------ | --------- | ------------ |
| `/movies`          | 547 → 489 KB | 250 → 236 | 464 → 460 ms |
| `/dashboard`       | 494 → 439 KB | 237 → 220 | 536 → 524 ms |
| `/search?q=star`   | 439 → 372 KB | 215 → 195 | 532 → 580 ms |
| `/admin/analytics` | 441 → 365 KB | 218 → 186 | 632 → 596 ms |

LCP stayed within run-to-run noise; the flat LCP on `/search` is noise on this run, not a systematic change.

`bun run build` → `dist/index.html` eager `<script>` + modulepreload graph, raw sizes from `dist/assets`:

| Startup graph  | Before    | After     | Change |
| -------------- | --------- | --------- | ------ |
| Eager JS (raw) | 757,120 B | 610,329 B | −19.4% |
| Eager JS files | 20        | 15        | −5     |

Static import closure of each route chunk, measured by walking `from "./…"` imports through `bun run build` → `dist/assets` and summing the emitted JS (gzip at level 9, computed identically before and after):

| Route static closure       | Before             | After           | Change           |
| -------------------------- | ------------------ | --------------- | ---------------- |
| `/movies`, `/series` gzip  | 436,604 B / 121 JS | 427,527 B / 114 | −9,077 B (−2.1%) |
| `/details/$id` gzip        | 380,760 B / 119 JS | 371,389 B / 111 | −9,371 B (−2.5%) |
| `library-view` chunk (raw) | 323,482 B          | 323,482 B       | unchanged        |

Invalidation fanout counts seeded one query per plugin key factory (`tests/plugin-invalidation.test.ts`):

| Plugin interaction              | Before | After | Change |
| ------------------------------- | ------ | ----- | ------ |
| Catalog install / uninstall     | 8 keys | 4     | −4     |
| Enable / disable / reload / pin | 8 keys | 3     | −5     |

### Fixes

- **Library path controls no longer truncate into unusable fragments** — the four dropdowns had a fixed `sm:w-144` strip and no visible labels, so users saw "Domyślny tryb (z…" four times. The path now gets the full row and each control has its own label and short value.
- **Raw notification keys are gone** — `notification.library_added_digest` and the other digest/backup templates no longer appear in the notification list, toasts or navbar.
- **Admin settings no longer show raw keys or enum values** — `playback.completionThreshold` and options such as `domain_allowlist` are localized; a test still covers the "keep unsaved edits while searching" behavior with the humanized label.
- **Sticky toolbars and sidebars start below the announcement banner** — `--sticky-top` is now shared by the page toolbar and the details/person sticky columns instead of assuming the navbar started at the top.
- **Resource-alert codes from the admin resources page translate too** — `system.memory_high`, `system.memory_critical` and `system.disk_low` were missing from the runtime code map and printed raw.
- **Poster alt text and heatmap fallback are localized** — the mobile details poster no longer uses a literal "Poster", and the insights heatmap no longer falls back to "Weekend".

- **Every SDK capability now has a localized explanation in the admin UI** — `historyRead`, `realtimeRooms`, `discoveryHooks` and `pluginService` no longer show their raw wire names; a contract-driven test guards the full capability list in both locales.
- **Admin settings keep unsaved edits while the search field filters the page**, and the form re-seeds only when the server values actually change.
- **Switching profiles refreshes the active playback session list** instead of leaving the previous profile's sessions in place.
- **Subtitle edits no longer refetch the static provider registry**, so the admin subtitle page makes fewer requests.
- **Playback progress writes use the shared SDK transport**, so the keepalive write survives page teardown everywhere.
- **Offline reload no longer blocks public pages** — the root guard only redirects to setup when bootstrap answers successfully with `setup.next === "setup"`. A network error, timeout or 5xx leaves the shell rendering, so the connection state and retry stay available instead of a blank error screen.
- **Library deep links keep their filters** — opening `/movies` or `/series` with `groupBy`, `foldersFirst`, `newIn7Days` or any other library query now forwards the query when the first library is chosen, instead of redirecting to the library and silently dropping it.
- **Split dashboard headings read as one sentence** — the two coloured title spans now carry one accessible name, so screen readers no longer announce "RecommendedFor you.".
- **Setup reuses the auto-created profile** — Better Auth's first profile is renamed and configured by the wizard instead of adding a second profile, so a fresh server starts with one profile.
- **Library edits use PATCH** — the admin editor no longer sends PUT to a PATCH-only route, and an unchanged root that is currently unmounted does not block the save.
- **Account security is in the profile menu** — change-password and two-factor settings are one click from every page instead of requiring a typed URL.
- **A single 401 no longer ends the session** — the client rechecks the session before redirecting to login, and a valid session survives a transient auth-cache miss.
- **Library paging stopped at 200 titles** — the infinite query had a client-side `maxPages: 5` cap while the server reported more pages, so a 280-title library only ever requested pages 1–5. It now keeps requesting pages until `page >= totalPages` (1–7 in that case, 280 titles), deriving continuation from the server envelope when `hasMore` is absent. The toolbar's result count and the grid now read the same server envelope, so a filter change cannot briefly show the new total over the still-visible old grid.
- **API contract check matched the wrong version** — the expected contract is now `1.4.0`, so clients stop reloading and showing a mismatch banner against a server that publishes the 1.4.0 contract.
- **Advanced filters closed on their own.** The panel closed on any press outside it, and Base UI select popups (scroll arrows, popup padding, the backdrop used to dismiss a select) counted as outside. Each filter is now a popover that owns its dismissal.
- **Applying a filter while scrolled down jumped the page to the top**; the URL update now keeps the scroll position.
- **Enter on a poster's play button, menu or genre chip opened the details page** instead of activating that control.
- **Hover effects on the navbar avatar and search icon never fired** (wrong Tailwind group name).
- **Edit buttons on admin metadata artwork were invisible to keyboard and touch users**; admin person cards had no focus indicator. The watchlist bookmark on posters had no accessible name.
- **Discover rows had no accessible name** — their heading ids contained spaces from the translated title.
- **Duplicate `main` landmarks** on the dashboard and three admin pages.
- The History page description now describes the page instead of reusing a "go back" sentence.
- **Button focus rings and error borders never rendered** — a missing space in the shared button classes (`focus-visible:ring-ringaria-invalid:…`) broke both utilities on every button.
- **Rating labels stayed in the language the page loaded in** — they were computed once at import time.
- **Nested interactive elements** — buttons wrapped in links (details files and episode play actions, profile menu items) are now single links styled as buttons.
- **A deleted trickplay preview no longer keeps requesting its sprite.** The player hides the preview after the first failed load instead of retrying it on every hover.
- **Next-episode navigation follows the server's smart-play decision** — the player reads the target and its label (season, episode, episode title, series and year) from the playback view instead of sorting up to 500 episodes in the browser, so it can no longer pick a different file than the server. Opening a series now issues one fewer request (the full-show episode list is gone); the episodes drawer still loads its own page on open.
- **Offline, expired and no-access states are separate** — a signed-in user without a connection sees a connection error with retry instead of the login form, and expired sessions and denied access have their own messages.
- **Touch targets in admin screens** — audit rows and their inspector, library cards and path rows, and the activity heatmap now meet the minimum touch target size on phones.
- **Announcement dismissal and links** — a dismissed announcement stays dismissed until a new revision, and relative links are validated the same way as absolute ones.
- **Worker countdowns show real time** — operation rows passed millisecond deadlines to a seconds formatter, so "starts in" and "remaining" showed values like `-10767:0:27` and `29983:33`. Pending jobs now count down in minutes and seconds, and overdue ones stay at `0:00`.

### Additional measurements

- `bun run build` after the layout/i18n/component/z-index/action/search/surface/dialog/auth/quick-connect/full-surface-audit pass: entry chunk **185.97 kB** (gzip **58.43 kB**), up from the last recorded **179.95 kB** (gzip **56.00 kB**) because the shared page/search/label/surface/dialog/auth/preference/stat components and localized settings/notification messages now ship in the shell graph; 723 JS chunks, **5,788.6 kB** total. `react-doctor` score: **77** (threshold ≥70).
- `bun run i18n:unused`: key parity 5,992/5,992 in `en`/`pl`; the only unused key is the pre-existing `admin_derivatives_manifest`.
- `bun run build`: eager JS 552,601 B → 552,329 B; library page chunk 50,330 B → 42,148 B; total JS 4,686,605 B → 4,717,111 B (+30.5 KB, the new navigation-menu and popover chunks), 592 → 592 chunks.
- `react-doctor` score after the change: 81; after the consistency pass: 80.
- `bun run build` after the consistency pass: eager JS 552,329 B → 552,707 B, total JS 4,717,111 B → 4,712,165 B, 592 → 589 chunks.
- `bun run build` for universal search: eager JS 131.61 kB → 132.04 kB, total JS 4,721.37 kB → 4,728.15 kB, 592 → 591 chunks; `react-doctor` score 80 → 80.
- `react-doctor` score for the single-season details view: 81 → 81.
- `bun run build` after the projected admin list: entry chunk 179.79 → 179.95 kB (gzip 55.96 → 56.00 kB), total JS unchanged within noise.
- Polling sites in the four idle-gated hooks: 4 unconditional `refetchInterval` closures → 4 `pollWhile` calls; active intervals (15 s / 30 s / 15 s / 60 s) and the three-failure stop are unchanged.
- `react-doctor` score stayed at **78 → 78** after the lazy-dialog and polling changes.
- `react-doctor` score stayed at **78 → 78** after moving card/details refresh actions behind a dynamic import and narrowing plugin invalidations.
- `react-doctor` score after the profile policy editor and picker: 77 → 76.

### Fixes

- **Dense cards lost their padding** — `Card` used `data-[padding=dense]:p-(--spacing(3))`, which Tailwind does not generate (the built CSS had no rule for it), so every `padding="dense"` card rendered with no inner spacing. It now uses `p-3`.
- **Trickplay library rows touched the card edges** — a direct result of the dense-card bug above; the rows now have padding.
- **Removed admin titles repeated the breadcrumb** — see the breadcrumb change above.
- **User account reason shows once** — "You cannot change your own account." appeared twice under the account actions; it now appears once, next to the actions it explains.
- **User account heading has no trailing period** — the heading read "admin." for the account name; it now reads "admin".
- **Long media filenames wrap on phones** — an unbroken filename in the media file heading ran past the card at 375px (right edge at 576px); it now breaks inside the card (right edge at 343px).
- **Plugin settings action row fits on phones** — "Save configuration" and "Cancel" pushed the page to 386px on a 375px screen; the row now wraps and the page is 375px wide.
- **Collection editor shows one Save button** — "Save changes" appeared in the page header and in the sticky bar at the bottom, so the same action was shown twice at every width. The sticky bar is now the only one.
