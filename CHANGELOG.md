# v1.7.0

### Features

- **First-run setup can restore an existing backup** — the setup screen offers Restore from backup before any administrator exists: enter a backup file from the server's backups folder, optionally map old library roots, preview the restore plan with the setup token or loopback rule, then confirm to replace the database and restart; the dialog shows the queued restart state, the pre-restore backup name and a login link, and setup is skipped once the server returns.
- **Database restore outcomes and rollback settings notices are shown once** — after a restore restart the admin database page reads the persisted result and shows whether the restore completed or failed, whether the previous database was put back, secret fingerprint warnings, the pre-restore backup, completion time and duration, then acknowledges it with DELETE; after a rollback the admin settings page lists the settings reset to defaults and acknowledges that notice the same way.
- **Backup upload cap and large uploads are configurable from the restore page** — backup upload stays off by default but a toggle on the database restore page turns it on with the configured cap and streaming context, `system.database.backupUploadMaxBytes` has translated labels/descriptions and validates the server's 1 MiB–16 GiB range (default 2 GiB), and upload request timeouts scale with file size while cancel still aborts the request.
- **Downloads follow the server's navigation** — a Downloads entry sits in the user sidebar and links, the mobile menu, the command palette, the `/my` hub and the navbar indicator follow the server's `downloads` navigation id, so they are hidden when the active profile blocks downloads and stay visible offline when navigation is unavailable.
- **Remote follows the server's navigation too** — the Remote entry in the user sidebar, command palette, profile menu and mobile sheet is hidden when the server's `remote` navigation id is not offered (for example when the profile blocks playback), instead of always showing, and stays visible offline when navigation is unavailable.
- **The player resumes and picks files as the server decides** — the player starts from the server's `resumePositionSeconds` on progress items, smart-play suggestions and next-episode neighbors instead of the raw saved progress and a local near-end guess (a saved position from a replaced file of another length is refused), and episode play buttons and the episodes drawer open the server's `preferredMediaFileId` instead of the default flag or first file (that default-first-file fallback remains only when `preferredMediaFileId` is absent); an absent `resumePositionSeconds` starts from the beginning instead of a local guess.
- **The web UI takes its API contract from the SDK** — the contract version and build metadata come from the SDK's `API_CONTRACT_VERSION` (1.7.0) instead of the website's own package version, and the `VITE_API_CONTRACT_VERSION` override is gone; scheduled-task triggers added in the admin are saved without an id and the server assigns it.
- **The player starts from essentials and fills in the rest in the background** — the player now reads the 1.7 resources: the file with streams, the title and resume progress gate the session start, while the episode, markers, chapters, subtitles, next episode and subtitle delay load after playback starts and never block the first frame. The subtitle dialog shows a loading row until the list arrives.
- **Seasonal looks** - While a plugin runs a holiday event, the site is decorated (logo, top bar, hero, section titles, posters, user/admin sidebars and footer). Falling particles are hidden under reduced motion, and the player and TV mode stay undecorated.
- **Library grids ask for posters only** — a library request names the poster as the only image kind, so the backdrops and logos of its titles are not sent.
- **A server ahead of the page shows a banner instead of a blocked screen** — the web UI stays usable and administrators get an Update web UI button in the banner; the page blocks only when the server no longer serves a page that old.
- **Account security uses the `/me` routes** — sessions, password change and two-factor setup call the new account routes, and the sign-in two-factor step sends one `verify` request with the chosen method.
- **The shell reads the server's separate resources** — the viewer is composed from `/server`, `/setup`, `/announcement` and, for a signed-in caller, `/me`, `/me/permissions` and `/me/navigation`, with profile preferences loading lazily from their own route, instead of one `/bootstrap` payload. A signed-out visitor makes three public reads and no authenticated ones.
- **Local videos in the navigation** — a "Local videos" entry sits in the top menu next to Movies and Series once the server has a local videos library. It opens the first library, its hover panel lists every local videos library with the same quick filters, and each library has its own page at `/local-videos/<id>` with the usual search, filters, sorting and library switcher. The entry stays hidden while there is no such library.
- **The downloads manager keeps its view in the address** — search, status and type filters, sort and page live in the URL, so reloading, copying the link or using Back/Forward restores the same view; changing a filter returns to the first page and the page size stays fixed at 25.
- **The web UI is unfindable by search engines and AI crawlers** — the standalone server sends `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet, noimageindex` on every response (pages, assets, errors and proxied API replies), `index.html` declares the same directives in a robots meta tag, `robots.txt` disallows every crawler, and the build fails if either artifact is missing from `dist/`, so a self-hosted instance is reachable by its exact address only.

### UI

- **Plugin administration opens on installed plugins and separates its settings into tabs** — `/admin/plugins` defaults to the installed list, the plugin settings page groups configuration, permissions and consent, contributions, operations and interface into the same vertical tab rail as `/admin/settings` (with plugin-contributed admin tabs in the rail and the active tab in the address), and reaching a section no longer downloads the other panels until that tab is opened.
- **User and profile deletions preview their impact** — the confirmation dialogs call the server's `dryRun` preview and show profiles, active sessions, avatar files and plugin refusals before the delete button becomes available, warning when a plugin will refuse the deletion.
- **Setup shows labeled IPv4 and IPv6 endpoints** — the first-run screen lists every advertised LAN endpoint with its interface and address family label, falling back to the legacy address list when a server does not send labeled endpoints.
- **Plugin schema text constraints and declared consent scope are visible** — plugin UI schema text, textarea and secret fields enforce `minLength`, `maxLength` and `pattern` with inline messages and native input attributes, and the plugin consent panel renders hosts, quotas, routes, providers, operations and CSP sources when the server includes the grant scope.
- **Rollback and notification settings show the server's facts** — the rollback preview lists the pre-update backup file, previous API contract, previous database schema and plugins that will be incompatible after the rollback, update history shows the linked backup file, notification settings render the translated webhook, push and timing controls (the webhook URL shows the server's masked current address read-only and accepts only a new https URL, never the `[REDACTED]` placeholder, and the server-owned webhook signing secret stays server-managed (never shown, editable or sent back)), unknown server settings get a translated generic label with the raw key, and the player subtitle picker says when no subtitles are available using the same wording as the app.
- **The mobile menu carries the language choice** — below the xl breakpoint the top navbar drops the language button so narrow phones keep their navigation controls; the mobile sheet lists all seven built-in languages with the active one marked, while the xl desktop navbar keeps its dropdown.
- **Loading and error states stay informative** — `index.html` paints a boot splash until the app renders, lazy route layouts show a shell skeleton, route error screens keep a static description while the translator loads, auth guard reads time out into the retryable network state, plugin slots and embedded frames show skeletons, the command palette shows a loading row for libraries and uses the shared empty state, and the profile policy select stays disabled while policies load. Icon buttons grow to 44 px on coarse pointers, PIN entry hints a numeric keyboard, textareas fall back to rows, file pickers use the `sr-only` pattern for iOS Safari, details episodes use a native fixed-height scroll area on touch, and spatial navigation also mounts on `/admin` and `/setup`.
- **User ratings are the three buckets only** — the exact 0–10 score, the rating-scale setting (like / 1–5 / 1–10) and its numeric readout are gone. The details page offers dislike, like and love (0–2), the rated shelf on the home page and the library "my rating" filter describe the same buckets, and catalog ratings from providers are unchanged.
- **Audio channels and bitrates speak the interface language** — stream specs no longer print the English "Stereo", "Mono" or "5.1 Surround" in every locale, a missing year no longer prints "N/A", and bitrates use the locale decimal separator (12,0 Mbps in Polish) instead of a fixed dot.
- **Bulk selection follows the filter, and the delete dialog names its titles** — changing the search, type, category or other filters on the admin metadata and plugins lists clears the selection made under the previous filter (changing page or sort keeps it), and the delete-selected dialog on the metadata list names the selected titles on the current page instead of showing only a count, with the rest reported as a count.

- **Settings say where they live, and profile settings save at once** — the general and playback settings no longer keep a draft behind a Save button: every profile choice (theme, interface language, playback, subtitle look, notifications, hidden pages) saves immediately and applies on every device signed in with the profile, and the theme follows the profile preference everywhere instead of this browser's own copy. Layout and display choices the server cannot store yet (details page layout, home rows, library view and order, spoiler-free mode, image and display tweaks, interface scale and accent) are grouped under "This device", labelled as browser-only, with one reset that restores them all.

### Fixes

- **The audio and subtitles dialog keeps track names readable at every width** — audio labels no longer wrap into narrow stacked words beside their badges and codec info (badges and codec details wrap as a row instead), subtitle row badges wrap the same way, and the dialog tab strip wraps instead of growing a scrollbar when the labels do not fit.
- **Narrow admin and settings cards keep their labels readable** — plugin card counters no longer cut labels like "Providers", long preference selects such as the subtitle-language choice use the full card width until two columns fit, and truncated plugin names and media file names/paths expose their full text in a tooltip.
- **Plugin cards explain a refused action once** — when several actions on a plugin card are refused for the same reason (such as an incompatible plugin state), the card shows that reason once instead of repeating it under the action row.
- **Resource alerts match the server payload** — the admin resources alerts no longer refer to the retired worker, metric and threshold fields; each alert shows the translated server code with its params, timestamp and severity badge.
- **Server errors, embeds and release builds are safer and clearer** — a common-password `auth.weak_password` refusal says the password is too common or breached instead of claiming a length rule, restore path-mapping and backup-target reasons are translated, markdown images accept only same-origin app paths (no external host allowlist) so remote tracking pixels never load, plugin embed iframes can no longer escape their sandbox through a popup, the standalone server emits the same-origin API marker only when it proxies the API, a non-loopback `http://` API base is refused on an `https://` page as mixed content (loopback stays allowed), release builds ignore local `.env` files and inject a generated frontend build id, the production bundle boots under the strict CSP without `unsafe-eval`, the database retention notice no longer hardcodes seven backups, and the Firefox minimum is documented as 128.
- **Notification settings recover cleanly after a failed restore** — restoring the notification section clears stale invalid extra-field state so the next edit can save, and only explicitly public notification keys are rendered as generic rows so secret or future unknown keys stay hidden.
- **Forms show translated validation messages and only save real changes** — every form with native `required`/`minLength`/`type=email` constraints now surfaces one localized hint instead of the browser's own bubble, the admin create-user form checks the e-mail format inline, the plugin repository form requires an actual http(s) URL, and Save stays disabled until a form actually differs from its saved values (notification settings, announcement editor, plugin config, edit library, profile preferences and settings sections); an out-of-range settings number blocks saving its section until corrected. Plugin schema number fields reject out-of-range drafts with an inline message beside the field and mark invalid controls with `aria-invalid`.
- **Uploads are checked before they are sent** — plugin archives, library images and subtitle files are rejected with an inline message when their extension/type or size exceeds what the server accepts, instead of failing after the upload.
- **Empty, loading and error states name the real situation** — plugin admin filters offer a no-match state with Clear filters and fall back to the Other category for installed plugins outside the catalog, keywords, audit, logs and worker stats distinguish an empty dataset from a filter with no matches, setup's empty plugin catalog no longer mentions an unreachable repository, a missing genre/keyword/company or title shows a not-found state instead of a connection error, a forbidden title shows a no-access state, database migrations/stats and the updates page show loading skeletons and retryable errors instead of null/zeros, and a failed plugin slot says it could not be displayed instead of rendering nothing.
- **Error states show the request reference for support** — a server error with a request id shows that id and a Copy diagnostics button (status, code, method, URL) inside the error state, so a user report can carry the server's `x-request-id`.
- **Admin list actions and payloads stay consistent with the server** — the user list passes the delete mutation's pending state to the confirmation dialog so it cannot be dismissed or re-triggered in flight, the ban reason field is capped at the server's 500 characters, the marker form accepts an end equal to the start (matching the server), the settings `network.allowedOrigins` field has a short label instead of repeating its description, and the standalone API proxy answers 502 with a logged error when the backend is unreachable and 400 for a malformed URL. Logout no longer tries to erase HttpOnly cookies from JavaScript.
- **The standalone web server and dev server send browser hardening headers** — production pages and assets now carry a strict `Content-Security-Policy` (scripts only from this app plus the Cast sender, no framing or objects), `nosniff`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy`; HSTS is added when a TLS proxy forwards `https`, and the API proxy and realtime WebSocket proxy keep the outer `X-Forwarded-Proto` and forward the browser `Origin`/`Sec-Fetch-Site` so the server's WebSocket origin check applies. The theme boot script moved to a self-hosted file so the strict policy does not block it, and the service worker only caches this app's own `/assets/` responses.
- **Crafted text cannot reshape links or subtitle formatting** — provider links and cinema trailer embeds encode their ids as a single path segment or query value, subtitle cue text can no longer spoof the sanitizer's private-use markers to invent a formatting tag, and the avatar upload no longer advertises or accepts SVG files the server rejects.
- **Dates and device labels match the chosen language and actual browser** — month, weekday and relative-time formatters use the region-qualified locale (such as `pt-BR`) like the rest of the date output, and iOS Chrome, Firefox and Edge are reported under their own browser names instead of Safari.
- **The volume wheel in the player no longer scrolls the page while changing volume** — the wheel listener is attached non-passively so the player consumes the gesture.
- **The web player cancels superseded seeks and recovers from a stalled buffer** — a new seek aborts the previous session seek request so an older response cannot move the stream offset after the newer target, and a stream that stays buffering for 90 seconds without progress (generous for a long server seek) shows the playback error screen with Resume instead of spinning forever.
- **Safari and iOS playback keeps cookies, volume and picture-in-picture accurate** — the player requests media with credentials so native Safari HLS keeps the session cookie on split-origin deployments, volume changes fall back to the Web Audio gain when the video element ignores `video.volume` (iOS Safari), and the picture-in-picture button and shortcut are hidden when the browser lacks the API.
- **Exports and downloads work reliably in every browser** — history, settings, plugin configuration and admin file downloads click a temporary anchor attached to the page and revoke the blob URL after the click task, so Safari and Firefox no longer drop the download.
- **Server validation errors land on their fields, and 2FA failures are shown** — login, registration, setup, profile creation/editing and password forms now read the server's per-field validation details and show each message next to its control with `aria-invalid` instead of only a generic banner (a mapped field that is not rendered on the current step still keeps the generic message, and a setup-token error returns to the token step); the two-factor enable, verify and disable forms show their failure next to the password or code field; unlocking a profile accepts legacy 4–8 character PINs with letters, while setting a PIN still requires 4–8 digits.
- **Empty libraries, filtered lists and failed refreshes no longer look alike** — a library with no titles shows an empty-library message (with an admin link to libraries) instead of "No results", an active filter with no matches offers Clear all, and a failed filter/refresh keeps the last grid under a refresh-failed note with Try again; search keeps a native-search failure with a retry beside plugin results, identify renders its provider error as an error, downloads and admin subtitles distinguish a filter/search with no matches and offer a clear action, and the admin media list only offers Clear search while a search is active.

- **Video file search runs on the server and the list is paged** — searching a title's or episode's files sends the term to the server (which matches file name, path, id, edition, quality tag and source) and shows the server's matching page, with the count covering every match and pagination reaching the rest; the page no longer downloads every file to filter in the browser. Search and page live in the address, an out-of-range page clamps back to the last page (or shows an empty-page message instead of a blank list), switching titles no longer shows the previous title's files while the next one loads, and an episode's files page shows the episode label as its heading.
- **Image addresses refuse invalid ids** — an image link now validates its id through the SDK before becoming an address, so empty, dot-segment or unencodable ids are refused instead of producing a path to a different resource; valid ids produce the same address and display parameters as before.
- **A profile switch also clears media, subtitle and plugin data** — media-file reads, subtitle lists and plugin-backed data sources are filtered by the active profile's content policy, so switching profiles now drops their cached roots too; admin and profile-keyed preferences survive. Website dead-code detection is also back on: unused exports, types and duplicate exports are enforced again.
- **Series progress no longer stays from the previous profile** — profile switches now clear the season progress cache along with the genre, keyword and company card state, and playback progress changes invalidate the season progress reads too (with a shorter fallback stale time), so watched counts follow the active profile and refresh after watching.
- **Playlists show every item and reorder sends all of them** — the playlist page reads every page of items (so the default watchlist shows more than 500 entries), keeps the server's order, and drag-reordering sends the complete visible list instead of the first 500 items.
- **Admin user details and sessions refresh after a profile change** — the admin user detail and sessions queries now live under the same per-user key prefix as profiles, so saving, resetting or copying a profile refreshes them too instead of leaving a stale active-session count.
- **Generated plugin jobs show the server's title and description** — the worker list no longer tries to match plugin jobs by retired author-invented ids; namespaced plugin jobs format their title generically and fall back to the name and description the server sent.
- **A seek no longer snaps back to the previous position** — the player's playhead has one owner, so a seek that lands between a progress tick and its animation-frame publish is no longer overwritten by the stale tick; the subtitle offset is derived without render-phase state writes and the controller and its settings control share one subtitle-delay read.
- **Session stops, plugin catalog, update history, live streams and maintenance progress show translated messages** — stopping playback for an administrator now shows the translated administrator-stopped message in the player toast and error screen instead of the raw `admin.terminated` code or the server's English sentence; plugin archive validation and a rolled-back catalog install translate the server code (falling back to a generic translated error) instead of printing validator diagnostics or the raw load error; update history translates known error codes and keeps plain interrupted-run sentences; stopping a single live stream uses the same translated title as the bulk stop instead of interpolating the HTTP error text; and the maintenance progress card shows translated stage labels and code details instead of raw stage codes and English server sentences.
- **Unchanged data is no longer downloaded again** — the web UI checks each read with the server and reuses its copy when nothing changed.
- **A profile switch clears every profile-scoped cache** — title history, episode progress/up-next and search results now reset together with the rest, so a switched profile cannot read the previous profile's data; the watch-status batch resets too. Pinned by a mutation-checked test.

- **Search no longer says "no results" while a plugin search is still running** — the native and plugin searches shared one content switch: the native empty state painted while the plugin query was pending (5 false-empty samples, visible ≈800 ms) and arrived plugin rows stayed hidden behind a slow native search (plugin paint ≈930 ms after its data). The plugin section now renders on its own arrival and the empty state waits for the plugin search for the same term, including its 500 ms debounce window: false-empty samples 5 → 0, plugin paint lag 34/61 ms after its data in both delay orders, request counts and the settled HTML identical.

- **Deep page links stop at the server offset ceiling** — collections, the watchlist and the admin lists accepted any `?page=` value and sent offsets past the server's 10,000-row ceiling, which answered with an error instead of a page; a page past the ceiling now falls back to the first page, as the search and upcoming validators already did. The search validator derives its ceiling from the 24 rows a search page actually reads, so search pages 202–417 are accepted instead of falling back to page 1.
- **Sign-in returns to the page you asked for, and only inside the app** — a protected deep link (including a player link) is carried through login and profile selection instead of landing on the dashboard after a signed-out visit or an expired session, and the `redirect` parameter now accepts only root-relative app paths, so a crafted sign-in link cannot bounce the browser to an external site.
- **Protected links answer the same way however you arrive** — the login, profile-selection, expired-session, no-access and admin decisions are made once, before the page loads, so a deep link and an in-app jump to the same address show the same screen; a non-admin opening an admin link is sent away before the admin area's code is downloaded.
- **Plugin actions can no longer point the app at arbitrary web addresses** — manifest navigate/external actions and schema/element-host navigation now accept only root-relative app paths (navigate) or http(s) URLs (external); anything else — a `javascript:` or protocol-relative href, say — is ignored instead of running in the trusted shell.
- **Season episode lists no longer stop at the first page** — the player episode drawer capped a season at 500 episodes, so longer seasons lost their tail; the drawer, the details season list and the whole-series episode index now read every page, and progress counts cover the full series.
- **Server-provided links are checked before they become links** — rating-source links, the release-notes link, a plugin's homepage and subtitle content links now accept only http(s) URLs or app-relative paths; anything else (a `javascript:` or protocol-relative address, say) renders no link instead of an anchor into trusted UI.
- **Database restore sends the path remapping it validated** — every path separator is normalized, not just the first, so a Windows-style remap is sent in the same shape the dialog approved, roots that differ only by separators are reported as duplicates before the restore runs, and bare roots (`C:\`, network shares) keep their trailing slash instead of collapsing to a relative path (a root together with a path under it counts as overlapping).
- **Casting recovers from a failed start, and stopping always wins** — a failed cast-framework load is no longer cached for the rest of the page's life, so the next cast attempt retries instead of staying unavailable; stopping a cast that is still starting no longer loads the media on the receiver afterwards.
- **The sleep timer pauses the TV while casting** — when a minute-based sleep timer expires during a cast, playback pauses on the receiver instead of only on the held local element; the end-of-episode mode does not apply while casting, which the cast overlay now says and the timer menu no longer offers.
- **Player dialogs keep keyboard users oriented** — the equalizer drawer no longer swallows playback shortcuts while it is open and returns focus to the settings button when it closes; the selected audio track, subtitle track and equalizer preset now announce themselves as pressed, and an unsupported graphic subtitle track says why it cannot be picked instead of hiding the reason in a hover tooltip. While an equalizer band slider has focus, letter and Space shortcuts still reach playback; the arrow keys keep tuning the band instead of seeking.
- **Plugin form fields are labelled, and required means required** — schema fields tie their label to the control (switches take their accessible name from the label), numbers outside their declared range are rejected beside the field as soon as the edit is committed, and submitting with a required field empty or an invalid number now stops with the field names shown and `aria-invalid` on each offending control instead of sending the request.
- **Landing redirects no longer trap the Back button** — the app root, admin, details and library index redirects, and the setup redirect, replace the history entry instead of pushing a new one, so Back leaves the landing page instead of redirecting to it again.
- **The loading screen announces itself** — while a page is still loading past the pending threshold, assistive technology now hears a "Loading…" status instead of silence.
- **Password fields name their autofill** — the password prompts around two-factor setup and disabling declare `current-password`, the one-time-code field declares `one-time-code` as a numeric `otp` input, and the plugin repository token opts out with `autocomplete="off"`, so password managers offer the right credential instead of guessing.
- **Diagnostics and stream details format numbers in the interface language** — the playback diagnostics bitrate, rendered-frame and dropped-frame counts and their percentage, the live-stream bitrate and session start, and the sleep-timer stop time used the browser locale's separators and clock format; they now use the app locale like the rest of the UI.
- **Player buttons and chapters keep their names at small widths** — the statistics button and the diagnostics copy button expose an accessible name even when their text labels collapse, and chapter ticks announce through the position slider's value text and the scrub tooltip instead of a title the slider covers.
- **Keyboard users can skip straight to the page content** — the web, admin and account layouts start with a "Skip to main content" link, and every page's `main` landmark carries the shared `main-content` anchor; the details and person pages grew one where they had none, and the standalone error, not-found and auth-state screens carry that anchor themselves when no layout landmark wraps them.
- **Error screens offer Back only when there is somewhere back to** — the 404 screen and the playback-error screen hide the Back button on a fresh entry with no in-app history instead of leaving the app or doing nothing; the playback error offers the dashboard link in that case.
- **Opening a plugin surface no longer runs its actions** — schema mount actions other than refresh (submit, call and delete included, with or without a confirmation text, plus navigate, dialog and toast actions) are skipped when the surface mounts and wait for the user; only data loading and refresh run on open, so merely displaying a plugin page cannot mutate server state.
- **Forward navigation lands keyboard focus on the new page** — following a link moves focus to the page's main landmark instead of dropping it on the body; Back and Forward keep the browser's own restoration and search-only changes do not move focus. The error and not-found screens inside the admin and account layouts no longer nest a second main landmark inside the layout's own. When the new page's chunk loads slowly, the focus waits for the new page instead of landing on the outgoing one.
- **Auth pages name themselves, and collapsed buttons keep their names** — the register and quick-connect pages set the document title like the other auth pages, and the icon buttons whose text labels collapse at small widths outside the player (media-file refresh and thumbnail actions, live-stream pause/resume/log/stop controls, the offline-download button and the library Files link) expose that label as their accessible name.
- **Admin form errors clear as fields are corrected** — announcement, notification-settings and create-user field errors disappear when the field changes instead of staying until the next submit (create-user also validates on blur), every message is tied to its control for assistive technology, the create-profile form no longer opens with a red required error, and the metadata editor refuses negative or non-finite budget and revenue amounts at save instead of sending them to the server.
- **Announcements and plugin navigation refresh live** — saving settings in another admin session refreshes the announcement banner immediately instead of after up to five minutes, and enabling or disabling a plugin refreshes permissions and navigation with it instead of leaving the old slices in the shell.
- **Watch progress from another device shows up right away** — a progress save on one device invalidates the progress and continue-watching views on the others over realtime instead of waiting out their 15-second stale time.
- **Scrub previews recover after trickplay regeneration** — when a regeneration replaced a file's trickplay sprites, the cached preview list kept pointing at the deleted sprites: each hover hid the failed sprite but still requested the next stale one, so one scrubbing session produced a 404 request per remaining sprite. A failed sprite now refreshes the artifact list and preview file once per failure window, and the next hover uses the regenerated sprites.
- **Marking watched uses watched history** — marking a title or episode watched from a card, the details page or Continue Watching now records it in the profile's watched history instead of storing a fake playback position at the end of the file, so the title shows as watched even when the file length is unknown.
- **Repeated admin controls name the row they act on** — scheduled-task actions (pause, resume, schedule, stop, run, run with payload and the per-category run-all), the plugin-repository enable switch and edit/refresh/remove actions, the live-stream pause/resume/details/log/stop controls, the admin download-job delete trigger and the library copy-ID button now announce the task, category, repository, stream, file or library they belong to instead of one shared name on every row; the live-stream pause button announces the pause action rather than the state “Paused”, the worker run-payload field carries a label tied to its JSON error message, and the icon-only trigger delete and process-list expander in the worker panel announce their trigger and expanded state.
- **Form fields take their names from their labels, and repeated actions name their item** — plugin configuration fields (switch, number, select, text and secret, with a named show/hide-secret toggle), the worker purge-history selects, the TV reassign season/episode selects and the add-language select now expose their visible label as their accessible name; API-key card actions (edit, replace secret, revoke) announce the key they act on, the notifications dropdown “Mark as read” announces its notification, the audit text filters carry names instead of placeholders alone, and the log viewer rows report their expanded state while its delete and fullscreen buttons announce their action and state.
- **The Wi-Fi only download switch is gone until the server can enforce it** — the downloads page offered a "Wi-Fi only" toggle that only saved itself to local storage and never changed how downloads transfer, so the switch and its note are removed.
- **Server refusals on the title page explain themselves, and admin filter groups carry their names** — a refused play, download or season download now shows the server's reason next to the disabled control instead of only in a hover tooltip (the header Play, the Download menu entry, each video version's Play with its context menu, and the season download, each tied to its button for assistive technology); the poster rating tooltip no longer contains source links that a keyboard user could not reach — the same named links live in the Ratings tab. The log-level filter prints the localized "All" instead of the English word in every locale, and the admin filter groups (audit action, log view/level/file type, library content type, plugin view/category, metadata media, download status, resources history window and the identify search/action modes) announce their group name, while logging out a device session names the device on the button and in its confirmation dialog.
- **Library provider rows, the cache refresh button and the TOTP secret field announce their names** — the provider priority and enabled controls in the library editor now name the provider they belong to, the icon-only cache-stats refresh button announces "Refresh", and the read-only setup secret in two-factor verification is labelled as the TOTP key. The dashboard hero no longer reads a collection link from its slides: the current metadata list contract does not send collections, so that button could never appear.
- **Metadata locks, new-content badges and orphan trickplay cleanup now match the server** — saving a title in the metadata editor no longer clears field locks the editor did not change (the save sends locks only when the user actually toggled one, because the server does not return the existing locks to the editor); poster badges follow the server's new-content verdict including its configured window instead of a client-side 14 days, so an explicit no-badge answer is respected; and deleting orphaned trickplay directories clears the preview list instead of offering the same paths for deletion again.
- **The library list view loads every page** — scrolling to the end of the list view now loads the next titles like the grid view does; it used to stop after the first page with no way to request the rest.
- **Merge and split previews describe the operation they run** — changing the selected titles (merge) or the mode or path prefix (split) after previewing hides the preview and its confirmation until the user previews again, and confirming sends exactly the previewed selection or mode, so the dialog can no longer confirm one plan while applying another.
- **Bulk download failures belong to the action and view that produced them** — changing the page, filters, sort or search clears the failure alert instead of leaving it on screen with raw job ids, and starting another bulk action clears the previous failures even when that action itself fails.
- **Curation match and progress transfer previews describe the operation they run** — editing the metadata ID or changing the selected files after a curation preview, or a refetch changing the derived source/target/series of a progress transfer, hides the preview and its confirmation until the user previews again; confirming sends exactly the previewed input, so the dialog can no longer confirm one plan while applying another.
- **A bulk download action that finishes after a view change leaves the new view alone** — changing page, filters, sort or search while a bulk action runs no longer lets its completion resurrect the failure alert on the new page (with raw job ids) or clear the selection made there.
- **Loading and failed reads no longer pose as empty results** — the progress transfer page shows a loading state while the account's profiles load and an error with a retry when they fail (instead of inviting profile creation), a failed series search reports the failure with a retry instead of "No series found", the library edit page shows a retryable error instead of "Library not found" when the library list fails to load, and the downloads cleanup note waits for the server's answer instead of claiming the automatic cleanup is off while the preview loads or fails; the trickplay storage migration preview also hides when the destination changes after previewing, so the per-file plan on screen always belongs to the move that would run.
- **Failed reads no longer pose as empty results in the remaining admin and player views** — live activity no longer claims the server is safe to restart when its read fails (and the select-all stream checkbox now reports a partial selection), the ended-sessions list, the API key editor, the plugin repositories page and the library editor's path health each show a retryable error instead of an empty or all-healthy state, the player episode and collection drawer reports a failed read instead of an empty season or a blank body, and the identify panel reports a failed provider search instead of "no matching titles".
- **Failed sessions, season/episode picks and the up-next queue no longer pose as empty** — the account's sessions section shows a loading state and a retryable error instead of claiming nobody is signed in, and "Sign out everywhere" stays reachable after a failed read; the reassign season/episode selectors explain a failed read with a retry instead of leaving empty selects and a silently blocked Apply; the player's "Up next" overlay omits its queue section while the queue loads or fails instead of claiming there are no upcoming episodes.
- **The player collection drawer names its remaining failure and empty states** — an empty collection now says it is empty instead of rendering a blank body; a failed playback-suggestions batch shows a retryable note above the still-visible rows instead of disabling every row without a word, and a failed collection-details read is announced with a retry instead of silently falling back to release-date order.
- **The artwork gallery tells a failed read apart from no artwork** — when the provider-candidates read fails, the gallery shows a retryable error instead of claiming the providers have no artwork of that type.
- **The add-viewing dialog says when its season and episode lists failed to load** — each failed read gets its own retry note above the dialog actions, and recording a whole-title viewing stays possible either way, instead of the episode picker silently disappearing or sitting empty.
- **The trickplay regeneration section no longer loses its actions without a word** — a failed libraries read shows a loading skeleton and then a retryable error instead of an empty grid, and a failed title search or seasons read shows a retry next to the controls it blocks.
- **Cached player queues and suggestions survive a failed refresh** — the up-next overlay keeps showing its queue rows from the cache when a refetch fails (instead of leaving the card empty), and the collection drawer no longer announces a suggestions failure above rows that already loaded.
- **Failed reads no longer pose as empty in the remaining menus, selectors and editors** — the profile preferences editor shows a retryable error instead of a default-filled form whose Save silently did nothing and whose Reset deleted overrides unseen, the assigned-metadata card no longer claims a file has no metadata, the notifications dropdown no longer says there are none beside a live unread badge, the three "Add to playlist" menus no longer claim there are no playlists, the muted notification types and the profile-policy selector explain a failed read with a retry instead of an empty hint or a vanished control, the identify form disables its provider select with a retry when the provider list fails instead of a silent Search, and a plugin page host reports a failed read instead of claiming the plugin or page does not exist.
- **Cached lists keep their content when a refresh fails** — the worker operation jobs table no longer disappears on a failed poll, the details seasons section no longer swaps its seasons and episodes for an error when a scan-triggered refetch fails, and the admin plugin cards, the playlists grid, the Top 10 shelf, the collections grid with its pagination, the media file cards and the admin profile policy cards all stay on screen from the cache when their refetch fails; the error state with a retry still appears when there is no cached data.
- **Admin editors and the remaining pages keep their cached content when a refresh fails** — a failed refetch after a successful save no longer unmounts the metadata, artwork, merge, split, identify, media-file, scan, collection and plugin-config editors (the form, its unsaved edits included, stays on screen behind a retryable note instead of losing the draft), and the title page, dashboard shelves and hero, taxonomy, collection, My Hub, search, insights and Wrapped, remote and devices, downloads, reassign tabs, path picker, setup plugin step and metadata providers all keep their cached rows when a refresh fails; the full error state still appears only when there is no cached data.
- **The remaining admin pages and lists keep their cached content when a refresh fails** — the admin downloads queue and statistics, the API keys list and editor, the resource charts and cache statistics, the analytics tables, the backup cards and targets, the curation findings and candidates, the worker queue, scheduled tasks and history tabs, the ignored-assets panel, the merge candidates and the plugin operations, contributions and grant panels now stay on screen from the cache when a refresh fails instead of swapping to an error (and, the other way round, the companies grid, the upcoming groups and the worker history and activity tabs no longer show a full error state above rows that already loaded; those error states gained the retry the rest of the app has). The markers list no longer claims the database holds no markers under a failed read, and the dashboard hero disables its watchlist button instead of offering to add a title that may already be listed when the watch-state read fails with nothing seeded. The full error state still appears only when there is no cached data.
- **Editors, lists and polling sections keep their cached content when a refresh fails** — the settings, announcement and library editors no longer unmount their forms (with unsaved edits) when a refetch fails: the settings refresh button, a realtime resync or a failed post-save refresh now leave the form behind a retryable note. The same rule covers the taxonomy, collection, company, people and library lists, the setup library step, the admin media and metadata grids (which no longer show the skeleton on a same-list background refetch either), the subtitle list, the trickplay and derivatives summaries, the log viewer, the dashboard sections, the audit views and the update history under polling, both user pages, and the watchlist, history and library views — plus search, where an empty cached answer now keeps the "no results" state instead of reporting a failed search. The trickplay artifacts section also gained the retry its cold error state was missing. The full error state still appears only when there is no cached data.

- **Playback is no longer reachable only through an endless loading screen, and cached views survive a failed refresh everywhere** — when the first playback-view read fails, the player now shows its error screen with a retry (and a way back) instead of "preparing playback" forever, and a failed refetch of the view or the profile preferences no longer tears down a session already playing (changing the subtitle delay or downloading subtitles used to end playback on a transient read failure). The same cached-content rule now covers the rest of the remaining bare error gates: the marker and subtitle editors keep their forms and drafts behind a retryable note, the plugin surface, catalog detail and repositories, the collection order list (whose error state also gained its missing retry), the metadata linked-files section, the remote-access card, the playlist page, the discovery shelves, the player episode/collection drawers, the notifications list, the worker KPI strip and the admin API badge all stay on screen from the cache when a refresh fails, the discovery page no longer shows the empty-catalog state next to a failed first read, the dashboard "for you" shelf keeps its trending fallback when the recommendations refetch fails, and the identify panel no longer swaps cached candidates for a skeleton or an error while the same search refetches. A network failure while revalidating the signed-in session no longer closes the whole app for a user whose authorization is still cached; an expired or refused session is still sent to login or the no-access screen exactly as before. The full error state still appears only when there is no cached data.

- **Empty cached answers no longer pose as failed fetches, and the navigation libraries panel reports a failed read** — the notifications dropdown, the library grid, the muted notification types, the profile-policy selector, the three "Add to playlist" menus and the trickplay regeneration library list gated their error state on the derived list being empty, so a legitimately empty cached answer showed "failed to fetch" when a background refetch failed; they now gate on the query having no data at all, and an empty cached answer keeps its empty state. The same rule now covers the gates that read renamed error variables: the profile picker no longer swaps known profiles for the full error screen when a refetch fails, the person page keeps its hero and filmography, the progress-transfer form keeps its cached profiles, and the setup wizard keeps the step being filled in. The navigation libraries hover panel, which read no error state at all, now shows a retryable error when its first read fails instead of a silently empty list.
- **Details sections show their loading and failed states instead of vanishing** — the video versions, series progress, cast, actor shelves and collection sections each treated a pending or failed request differently (a pending list looked like a failure, a failed progress or cast request looked like empty data, and the collection shelf had no loading state); they now share one pending/error/empty switch, so each section shows a skeleton while loading and a retryable error when its request fails, while genuinely empty results still render nothing.
- **History no longer stops at the first hundred entries** — the history page read one page of 100 and could not reach older entries; it now pages through the server list with a load-more button, while the count stays the server total.
- **Back closes any dialog or sheet, topmost first** — browser/hardware Back closed only the mobile navigation sheet and the library filter sheet; the shared dialog, sheet and alert-dialog wrappers now register with the overlay history stack, so Back closes the topmost overlay and leaves the page underneath untouched.
- **Poster and episode cards are real links** — title cards activated through a focusable div dressed as a link while the real anchor stayed hidden from assistive technology (no address, no open-in-new-tab), and episode rows announced as generic groups with Enter only; the card body is now the link itself, named by its title or episode, activated by Enter or Space, with the play, options and watch-state controls kept outside it.
- **Details sections keep their cached content when a refresh fails** — the shared section switch behind the cast, actor shelves, series progress and collection sections showed its full error state whenever a background refetch failed, replacing content already on screen; the sections now keep the cached rows (or the empty state) under a compact "could not refresh" note, and the full error with retry still appears when there is no cached data. The note itself now carries the retry at every section that shows it (cast, series progress and collections included) and announces itself politely instead of as an alert, so the cast query shared by two sections no longer raises the same alert twice or shows two identical notes for one failure. The rated-titles shelf on My Hub had the same hole in its combined read: a failed first read of the title cards beside already-loaded ratings posed as "no rated titles" instead of the retryable error.
- **Profile settings tabs say when they cannot load, and rapid saves no longer fight** — the general and playback settings rendered an empty page while their preferences loaded and stayed blank forever when the first read failed; they now show a loading state and a retryable error. Immediate saves merge per field, so a slow save finishing after a newer tap no longer undoes it, and two failed saves land back on the server values instead of an optimistic snapshot. Saves, copy and reset for one profile now also run one after another instead of in parallel: changing the same field twice in quick succession, or resetting while a save is still in flight, lands on the last requested state instead of whichever response arrives last. The same queue covers the player's subtitle-style saves and the administrator's profile-preferences editor (its Save and Reset no longer race each other), so a late echo there cannot undo a newer change either. The settings group titles and hints are also translated in German, Spanish, French, Italian and Portuguese instead of English copies.
- **The device reset restores the Continue Watching sort and the player choices too** — "Reset this device's settings" now also returns the Continue Watching sort and every locally stored player preference (volume, mute, rate, seek step, aspect, subtitle look, preview and chapter choices, time labels, equalizer and the bitrate cap) to their defaults; the session-only audio delay is session state, not a device choice, and stays out. The search page's plugin-results switch is part of the reset too, and one blocked local store no longer stops the remaining resets.
- **Bulk artwork refresh counts finished titles, not queued ones** — the admin bulk refresh asked the server to queue one artwork operation per title and reported "refreshed" as soon as it was queued; it now waits for each operation to actually complete and counts only those, so a refresh that later fails is reported instead of claimed as done. A single title's artwork refresh waits for its operation the same way instead of claiming success as soon as the job is queued; a status read that keeps failing ends the wait as a failure instead of polling until the budget runs out, and leaving the page stops the waiting. The card and title-header artwork actions now announce the queued job at once, stay disabled while it runs (repeat clicks join the running refresh instead of queueing duplicates), and stop waiting when their view unmounts — leaving a page no longer reports a cancelled wait as a failure or sends the rest of a bulk chunk that was abandoned mid-queue.
- **Admin bulk metadata refresh queues again** — the admin metadata list's refresh-all and refresh-flagged actions queue a full refresh for every matching title through the per-title refresh route of the current contract, and a title that cannot be queued is reported in the result instead of silently stopping the sweep. The sweep also stops early when the session is refused or three titles fail in a row (instead of firing one request per remaining title to the end of the catalog), and the titles it never attempted — later catalog pages included — are counted in the result.
- **Continue Watching on the dashboard shows its loading and error states** — while the row first loads it shows a skeleton instead of popping in, and when the first read fails it shows the error with Try again instead of disappearing like an empty shelf.
- **Admin controls require an explicit server allow, and unknown server codes fall back to translated text** — admin plugin, user, download and update actions were enabled when the server sent no decision for them; only an explicit `allowed: true` enables a control now, matching the title page and the no-decision-means-deny rule. The duplicate admin reason helper is gone, the user download delete action uses the same rule, and server codes the web catalog does not know yet in resource alerts, ignored-asset reasons, curation results and mismatch reasons, FFmpeg diagnostics and scan-reason badges render a translated fallback instead of the raw code.
- **Database restore remap rows and backup targets work over plain HTTP** — adding a restore path-remap row or a backup target called `crypto.randomUUID()` directly, which is undefined outside secure contexts, so on a plain-HTTP LAN address the buttons threw and did nothing; both now generate their ids through the shared fallback that builds a v4 UUID from `crypto.getRandomValues` when needed.
- **Subtitle search and first-run setup failures also show a toast** — a failed subtitle-provider search and a refused first administrator creation announced themselves only in the panel line and the wizard banner; both now also toast the failure with the translated server message, and a failed subtitle download's toast carries that description too.
- **Copy buttons work over plain HTTP and report failure honestly** — copying a link, id or JSON on a plain-HTTP LAN address failed outright, because browsers expose the clipboard API only in secure contexts (HTTPS or localhost) and the live-stream and player-diagnostics JSON buttons bypassed the shared copy helper entirely. All copy actions now go through the one helper, which falls back to selecting a temporary field when the Clipboard API is missing or refuses, and only reports success when the text actually reached the clipboard.
- **A failed device sign-out keeps its confirmation open** — logging out a device (or all other devices) from the Devices page swallowed the failure in the page, so the confirmation closed as if the sign-out had succeeded and its error handlers never ran. The failure now reaches the dialog, which stays open while the sessions hook shows the error once.
- **Assistive technology gets named controls and headings across the web app** — preference selects take their name from their visible label, carousels name their region and slides and respond to arrow keys from a focused card, active navbar links carry `aria-current`, the breadcrumb's current page is plain text instead of a disabled link, the dashboard keeps an `h1` in its empty and error states, plugin pages expose their title and step nested section headings down, the player names its video and caption track, the audio/subtitle dialog uses `h3` section headings, table headers default to column scope, and the player and setup pages sit in a `main` landmark with a setup skip link. Changing setup steps moves focus to the new step heading, and programmatic scrolling respects reduced motion; the subtitle overlay is no longer a live region, and arbitrary pixel text sizes became rem so the interface scale reaches them.
- **Narrow phones keep every control reachable** — the player uses `dvh` and wraps its footer control groups instead of clipping them, bottom sheets and drawers keep clear of the safe-area insets, toasts sit above the bottom navigation, the bottom navbar truncates long labels and the account navigation scrolls rather than overlapping icons, hover-only actions stay visible on touch, fullscreen logs, the log sidebar and viewer and dialogs use dynamic viewport units, fixed-width popovers fit a 320 px screen, and the navbar/announcement heights scale with the interface scale.
- **The announcement banner stays readable in every theme** — its title, message, link and dismiss control keep the level-colored border and tint but now use the regular foreground instead of the `*-foreground` tokens, which are built for saturated backgrounds and left the text at 1.07–1.25:1 against the 10–15 % tint; a token-level contrast test now holds the three levels to WCAG AA in both themes.
- **Library paths are saved trimmed** — the create and edit library forms checked `trim()` for validation but sent the raw input, so a pasted `/media/films` failed the server's path validation; both forms now send the trimmed path.
- **The standalone web server refuses an invalid `PORT` with a clear message** — `PORT` was passed to `Bun.serve` as `Number(value)`, so `abc` became `NaN` and crashed obscurely; it is now validated as an integer in 1–65535 at startup.
- **Spatial navigation still skips invisible elements when a browser ignores `checkVisibility` options** — older engines accept the options object but do not check opacity, so an `opacity: 0` element could take d-pad focus; the computed style is checked as well.
- **Settings and remote-access hints match what the server actually checks** — the login-attempts setting says it counts every attempt per account and address (not only wrong passwords), and the loopback hint adds that `APP_TRUSTED_PROXY_COUNT` must match the number of proxies in front of the server.
- **Date-only values keep their calendar day and year in every timezone** — release years, birthdays and age, episode air dates and upcoming-day labels no longer shift a day or year back in negative UTC offsets; date-only parsing and formatting use UTC while timestamps keep local display.
- **Setup and Quick Connect validate before sending and explain refusals** — the setup account step validates the e-mail format instead of only non-emptiness, a remote setup refusal shows its loopback/token message instead of generic “Access denied”, the setup-token hints point to `secrets.env` instead of the server logs, and pressing Enter in the Quick Connect redeem field no longer submits an incomplete code.
- **Library edits show save failures inline, and the first-library landing handles every outcome** — a failed library save shows the server's reason (or a translated fallback) in the form instead of only a toast, a settled empty or missing library list offers administrators a direct link to add a library instead of asking them to contact an administrator, and it no longer stays on “Opening the library…” when the query settles without data.
- **Empty library and watchlist states describe the real situation** — a navbar library panel with no libraries of that type explains there are none instead of rendering blank, and a watchlist type filter with no results uses a type-specific description instead of telling the user to add titles to the catalog.
- **The player reports failed seeks and waits for the pre-roll manifest** — a failed seek now shows a translated error toast instead of only logging, and playback waits for the plugin UI manifest before starting so a pre-roll cannot replace the player after playback has begun.
- **The dashboard hero can be paused** — a visible pause/resume control stops and restarts the automatic slide rotation (on top of the existing reduced-motion pause), and the poster/title cards suppress the native iOS long-press callout while keeping the app's context menu.
- **A root render failure shows an actionable screen** — an error above the router layouts and providers now renders a fallback with Try again and Home instead of a blank page.
- **Light-theme and profile-accent colours reach WCAG AA** — warning, info, destructive, primary and the blue and rose accents were darkened or paired with readable foregrounds to clear 4.5:1 on backgrounds, tints and solid buttons, and the colour-conversion helper behind the contrast tests now converts Oklch to gamma-encoded sRGB correctly so the guard measures real contrast.
- **Admin errors, confirmations and destructive actions explain what really happens** — the website translates the remaining `admin.*`, maintenance-confirmation, restore-remap, setup-token and `database.schema_newer` error codes, and plugin configuration rejections name the invalid field, instead of showing raw codes or a generic conflict or network error; the restore dialog warns that the server restarts and everything newer than the backup is lost; rollback warns that only server files return and the database is not rolled back automatically (manual restore from the Backup page); and the account-deletion warning lists what is removed: the profiles, watch data, downloads, push devices, notifications and API keys created by the account.
- **Plugin config strings, metadata editor fields and library paths validate before saving** — plugin configuration checks declared `minLength`/`maxLength` and `pattern` before saving and marks the offending field invalid (a stored secret left blank stays valid); metadata editor title, release-date, budget and revenue errors appear beside their fields and clear on edit instead of only toasting; library source-path rows no longer use native `required`, so a blank extra row does not block saving while one filled path still satisfies the rule.
- **Input borders and accessibility semantics reach AA** — input borders use token values with at least 3:1 contrast against the background, card and muted surfaces in both themes (guarded by a test plus a known WCAG vector check); table primitives render accessible captions on every admin and plugin table; carousels require a meaningful region name and leave arrow keys to form controls; the auth shell and completed setup gate provide a skip link and `main-content` anchor; the document sets `dir` from its locale; and redundant `activeProps` `aria-current` attributes were removed because the router already sets them.
- **Player controls require an accessible name, and Edge Android, Opera iOS and Samsung Internet are recognised** — every player control now passes an explicit `ariaLabel` to the shared button API, and user-agent parsing names the previously unhandled mobile browsers instead of their engine aliases.
- **Backup uploads no longer hit short timeouts silently** — SQLite backup uploads use a five-minute request timeout with an indeterminate progress bar and a Cancel action that aborts the request; the unsaved-changes dialog is statically bundled with its pages so opening it cannot fail on a missing lazy chunk.
- **Player start, empty states and stale field errors tell the truth** — a failed start-blocking read now shows its own error instead of an unrelated session error; the dashboard Continue Watching row shows a shared empty state, the completed setup gate uses the shared empty state and a 403 access-denied screen is visually distinct from an ordinary empty list; the real `auth.setup_token_invalid` refusal shows a translated setup-token message, a mapped setup field outside the rendered step keeps the generic banner, and stale invalid setting fields clear on re-seed, reset and unmount.
- **URL parsing works without `URL.canParse`, and release tooling is pinned** — Quick Connect link parsing and building fall back to the `URL` constructor when `URL.canParse` is missing; React Doctor is pinned to 0.9.23 in scripts, hooks and CI; and the remaining workflow checkouts set `persist-credentials: false`.
- **Plugin contributions show their declared details** — the plugin contributions panel lists declared routes, providers and operations and shows CPU and memory quotas instead of hiding them behind summary counts; plugin hosts and CSP declarations remain a server-contract follow-up.
- **Series detail pages load again, and smart downloads ask the right query** — episode list reads now request the `mediaFiles` include fragment (the episode cards and player drawer no longer crash on missing files), and the smart-download plan sends the named `{ metadataId, count }` query instead of a string that serialized as `?0=0&1=1…` and returned 400.
- **Opening or closing an overlay no longer reloads the page underneath** — the shared dialog, sheet and alert-dialog history entry now uses the native `pushState` (bypassing TanStack Router's navigation patch), survives StrictMode's double effect without popping Back, and a synthetic pop no longer notifies the router; the dialog/Back close keeps the mounted player and its playhead in place.
- **Player controls update only the parts that change** — contexts keep stable identities across provider updates (volume/mute no longer rebuild `actions`, subtitle mutations no longer rebuild the subtitles slice), the player shell subscribes only to the paused flag while volume, subtitles, shortcuts, cast, audio delay and caption-track writes live in leaves, and hovering or clicking controls no longer churns the controls-visibility state; opening settings, toggling mute, changing subtitles or closing a dialog keeps the same video element and playhead.
- **The dev server starts without the Vite config-loader warning** — the two local config/script imports name their `.ts` files explicitly.

### Performance

- **The player stops re-rendering its whole surface during playback and control changes** — stable context slices and leaf subscriptions cut JavaScript program time in a 5 s powered-playback profile from 763 ms to 267 ms (−65%) with playback frame rate unchanged; setting, subtitle, mute and dialog interactions execute zero player-surface renders.
- **Dev page reloads no longer load one module per translation** — the dev server now serves Paraglide's locale-modules (builds keep message-modules for per-key chunk placement): a cold dashboard reload asks 696 resources / 648 requests with 8 message files and DOMContentLoaded at 348 ms instead of 6,951 resources / 6,903 requests (6,263 message modules) and 1,930 ms, and reaches the shell without long tasks (1 × 102 ms before).
- **First load drops the SDK common barrel, TypeBox schemas and profile-preference barrel** — runtime SDK common imports now target their individual schema-free modules (constants and validators split out of the TypeBox schema modules), profile preferences moved out of the profile CRUD hook, and realtime subscriptions load after the shell mounts: modulepreload falls from 18 files / 1,048 kB raw / 260 kB brotli to 17 / 748 kB raw / 198 kB brotli (−28.6% raw, −23.9% brotli), the entry `website` chunk drops 213.2 → 189.9 kB raw (51.8 → 45.8 kB brotli), the SDK `common` chunk (194 kB raw / 37.7 kB brotli) leaves the startup graph, the SDK `client` chunk drops 178.3 → 96.0 kB raw (37.7 → 20.2 kB brotli), and no built JS chunk carries TypeBox.
- **Breakpoint, below-fold and interaction-only surfaces become separate chunks** — navbar desktop menus, mobile sheet and bottom bar load per breakpoint/opening; dashboard shelves, admin dashboard/analytics/resources/worker/plugin/metadata panels, player cast and pre-roll overlays, setup restore/library steps and details menu/movie/series controls load only when rendered; the built-in library icon catalog loads only for `lucide:` icons. Route chunks shrink: `web-layout` 117.0 → 49.7 kB raw (30.7 → 14.0 kB brotli), `resources-page` 116.7 → 61.2 (29.1 → 16.8), `plugins-by-id-page` 111.7 → 39.0 (28.1 → 11.9), `worker-page` 159.1 → 123.1 (38.2 → 30.6), `analytics-page` 122.1 → 101.9 (29.6 → 26.4), `setup-page` 110.5 → 77.0 (28.6 → 21.0), `player-page` 186.9 → 160.7 (48.7 → 42.8) and `details-page` 126.7 → 105.6 (33.7 → 29.1).
- **Card rows ask for posters only** — library, discover, dashboard, top 10, taxonomy, studio, My Hub and admin title grids no longer request every image kind of each title: one title now asks for its poster only instead of all four kinds (poster, backdrop, logo, thumbnail), while the collection queue and dashboard hero still receive the backdrop they draw (two kinds instead of four).
- **A resume link starts without waiting for saved progress** — when the player URL already carries a finite positive `?resume=`, the start-blocking progress read (and its route prefetch) is skipped, so the session starts after the media file and title metadata alone; a link without a valid resume still reads progress for the server's resume position.
- **The details, downloads, watchlist and admin user pages read each resource once** — details actions ride the hero request's `actions` include instead of a second full title read; the downloads quota comes from the list page response instead of a second `listAll()` request; watchlist movie/series counts come from the page response `counts` instead of two count queries; and the admin user page's full composite seeds both the user and profiles caches so its normal path makes 2 reads instead of 4 (the fallback reads enable only if the composite fails without data).
- **The Top 10, player episode context and count-only reads ask for what they draw** — Top 10 requests card fields with `images`, `rating` and `state` instead of full rows; the player's episode context requests only `id`, `seasonId`, `episodeNumber` and `title` without media files; discover shelves include `state` directly, the new-in-7-days count asks for `id` only, and per-episode media-file reads use the projected list fields.
- **Download progress patches cached data instead of refetching the downloads root** — each `download:progress` event updates the matching rows in cached download list pages (keeping `quota`), admin job pages and per-job status in place; the terminal `download:updated` event still invalidates the root, and missing caches are left untouched.
- **A profile switch keeps the public viewer slices fresh** — switching profiles resets and refetches only profile-scoped permissions and navigation while the public server, setup and announcement slices survive.
- **An open realtime connection stops redundant polls** — while the event socket is open, worker stats (5 s poll → 0) and my playback sessions (15 s poll → 0) no longer poll and download queries rely on their events; resource, cache and admin stats keep polling because no event covers every change, and reconnect/resync refreshes the remaining keys.
- **A playlist page loads in one request** — the playlist page asked for the items and then the cards of its titles in batches of 100; it now reads both in one request. For a playlist of 250 titles that is 4 requests → 1.
- **The dashboard hero and recommendations shelf share one request** — the dashboard asked twice for the same recommendations list (5 hero slides with overviews and 12 shelf cards with reasons); one 12-item response now feeds both, so a cold dashboard load sends 6 → 5 requests (8 → 7 when the profile has no recommendations). The discovery page keeps its own card-only request and payload.
- **The dashboard and the discovery page load shelf by shelf** — the six discover lists were one query that waited for the slowest of them, so the hero and every row appeared together. Each list is now its own request: the dashboard hero asks for its 5 slides (the only ones that carry the overview) and shows as soon as they arrive, and a shelf is requested when it scrolls into view. On the discovery page the first screen sends 3 requests (recommendations, movies and shows for you) and the 3 shelves below it follow in the background once those answered, each with its own placeholder.
- **The recently added rows ask for card fields only** — the two dashboard rows no longer request the overview, collections and creation date of each title.
- **The title header does not wait for the files and episodes** — the page header, play button, rating and watchlist answer from a request with user state and smart play only; the episode tree and the file list load with their own sections.
- **The title page does not wait for the cast** — the details request no longer includes the cast list; it is requested from the cast section when that section is about to scroll into view and shared by the "more with this actor" shelves.
- **Hero suggestions warm up two slides at a time** — when the browser is idle the dashboard requests smart-play suggestions only for the hero slide on screen and the next one (5 → 2 requests on the first idle wave for a five-slide hero); later slides are requested as rotation reaches them, a suggestion already cached is not requested again, and a slide change cancels a warm-up that has not started or is no longer in the window.
- **A lighter boot path** — the icon helper used by the eager screens is inlined and the TV-only spatial-navigation engine is fetched on demand, so first paint preloads 16 files / 634,195 B (202,260 B gzip) instead of 18 files / 641,342 B (205,597 B gzip). Desktop and mobile never download the spatial-navigation chunk; TVs fetch it in parallel with the boot graph.
- **The API address is resolved once per document** — the client used to run a DOM query and up to two `URL` parses on every request and image URL. It is now memoized on the inputs it reads: per 1,000 resolutions the DOM query count drops from 1,000 to 1 and `URL` constructions from 2,000 to 2 (387 → 10 ns per call in the environment branch), with 73/73 URL-equality cases and the existing client matrix unchanged.
- **Subtitle cues are found by binary search** — the subtitle overlay scanned and allocated over every cue on each playhead tick (about 4–5 times per second). A prefix-max index over the already sorted cue list now visits 12.2 cues instead of 1,500 per tick (2,483 → 38 ns per tick on a 1,500-cue file), verified on 29,145/29,145 equal active-cue results across a 0.1 s sweep, exact boundaries, overlapping and zero-length cues.
- **Player dialogs load when opened** — the chapters, episodes, audio/subtitles, sleep timer and playback settings dialogs (410,452 B raw / 123,625 B brotli across 26 files) were downloaded and parsed at every playback start even when closed. Their triggers stay instant and the content is fetched on first open: the player page chunk grows by 10,052 B, but none of the dialog chunks load until a dialog is used. 237 player tests unchanged.
- **The Details page fetches one poster, not two** — both the mobile and the desktop poster were mounted with eager, high-priority loading, so the CSS-hidden variant downloaded too (3 main poster requests per view including the placeholder). The poster now mounts only for the matching viewport: exactly one main variant plus the placeholder, with the visible poster byte-identical (clipped screenshots sha256-equal at 1280×800 and 390×844, DPR 1 and 2).
- **Trickplay previews are parsed once** — two consumers each re-parsed the same VTT through a `select` that ran twice for the first consumer alone (3 parses → 1 on a 1,440-cue file), and the raw VTT plus a duplicate cue array stayed retained: about 248 KB + 198 KB freed per file. Boundary-time lookups are equal to the parser oracle on string and Blob inputs.
- **Fewer idle requests** — the my-playback-sessions poll now stops when idle (1 → 0 requests per 60 s; the realtime `playback:session:started/ended` events already refetch the remote page), and update-check polls back off after repeated failures (72 → 8 requests per 60 s per endpoint while the server is down, first success after 3.3 s of recovery).
- **Card hover preloads only on intent** — hovering a card preloads its details route after 250 ms instead of instantly; a quick 10-card sweep now starts 0 details preloads instead of 11, while deliberate edge/title hovers still preload.
- **Startup requests overlap with boot** — the viewer's server, setup and announcement reads are preloaded at HTML parse time, the matched lazy route chunk starts loading as soon as the router exists instead of after the viewer gate (chunk start +304 → −7 ms, chunk complete 510 → 201 ms), `/me` starts in parallel with the viewer and the viewer reuses that same request, and the separate `/server` contract check is skipped when the viewer already answered it (1 → 0 requests per cold load; `/setup` keeps it).
- **Service worker navigation preload** — the browser now starts the navigation request while the service worker boots; cold-worker response start 4 → 3 ms median, the 3 s half-open fallback and the offline shell are unchanged.
- **The standalone server serves fresh HTML without a restart** — `server.ts` re-reads `index.html` when its mtime/size changes (an in-place `dist/` swap is picked up immediately instead of staying frozen for the process lifetime) and answers conditional requests with ETag/304; missing hashed assets still return 404.
- **Offline fallback cover is precached** — poster-less cards show the default cover offline instead of a broken image; 8 → 9 precache entries (+3,354 B install cost).
- **Pages request only what they render** — Upcoming no longer fetches full media-file rows per card (20 cards: 20 calls / 45,800 B → 10 calls / 530 B), the episodes drawer asks for 4 fields instead of whole rows (191,206 → 29,246 B, −84.7%), watched history is projected to the fields it shows (113,540 → 25,270 B, −77.7%), and the Details seasons/files scopes request ids only (29,054 → 27,566 B).
- **Poster grids get watch state with the grid response** — `include=state` is now sent by the library and card grids and seeds the existing query keys, so a grid mount makes 1 `/metadata` request instead of 3 (two batched status calls disappear) and the badges stay correct, including in-progress percentages.
- **The admin translation sweep pages at the server cap** — 500 ids per request instead of 20: 50 list calls → 2 for 1,000 ids, identical refreshed ids.
- **The shell loads less before it renders** — the viewer no longer fetches profile preferences nothing reads (2 → 1 requests; with a 300 ms-delayed preferences response the dashboard is ready at 931 ms instead of 1,391 ms), `/server` is requested once per boot with one shared cache entry (the dead `include=capabilities` is gone: `/setup` 2 → 1 server requests, 4 → 3 total), and `/me/permissions` + `/me/navigation` now start when `/me` resolves instead of after the whole first wave (permissions start 93 ms under 300 ms-per-request delays, impossible before). A failing preferences request no longer blocks the shell on an unread field.
- **Routes wait only for the viewer data they use** — the player deep link no longer fetches navigation and profile preferences before the playback view (playback-view start 189 → 140 ms with delayed navigation/announcement; navigation requests 1 → 0), and the profiles screen gates on the minimum slice it renders (ready 928 → 461 ms). The redirect matrix, including plain login vs expired session, is unchanged and unit-proven.
- **Card badges are right at first paint on discover shelves** — watch-status and watchlist shared one batcher per card each; they now share a single batcher, and discover, Top-10 and more-like titles seed their state from the existing batch: 60 cards mounting both hooks make 1 batched call / 5,533 B instead of 2 / 11,066 B (−50%). Network request count per dashboard is unchanged (the SDK already deduped concurrent calls) and the first window carries +446 B because hero slides are fetched earlier, not extra.
- **Navigating loads the page chunk before the guards finish** — an in-app navigation now preloads the matched route chunk while the viewer guards run (with guards delayed 300 ms each, chunk start moved from +615 ms after setup to −9 ms before it). Guards still gate the commit, redirect waste is bounded to the small index wrappers once per session, and with no delays the arm is within noise.
- **Shell links preload on intent, not on every mouse sweep** — the navbar, mobile sheet, profile menu, search group and the admin/user sidebars use the same 250 ms preload delay as cards: a 120 ms-per-link sweep now fetches 0 scripts (was 13 scripts / 132 KB on web and 33 / 713 KB in admin), a deliberate hover still preloads, and touch keeps its instant preload.
- **Search and admin lists rewrite the URL once per burst** — every search input (`/search`, admin users and admin people, web watchlist and collections, admin metadata, media, subtitles, markers, curation and audit) keeps the text in local state and navigates on the debounce: a 30-character burst commits 30 → 1 router transactions on each page with identical API requests and an identical final `?q=`, and the URL can lag the input by at most 500 ms. Keydown-to-paint on the admin pages drops from 11.7–13.2 ms to 2.5–3.0 ms.
- **Cards and portals hold less memory** — card state now seeds only the cards that actually mount (grid query entries 121 → 77, heap 13.68 → 13.64 MB, requests unchanged, 100/100 badges correct), portals share one `fullscreenchange` listener (a 400-card grid drops from 3,038 to 2,232 listeners, −806), and the LazyRender height cache is capped at 1,024 entries.
- **Filter combinations stop multiplying cache entries** — the library keeps the current and previous filter combination instead of every settled slider or typing step: library entries 8 → 3 and facet entries 7 → 2 in a typing session, with identical request counts and back navigation still instant.
- **Settings, sidebar and worker labels are built on demand** — module-level catalogs evaluated 426 + 33 + 5 messages at chunk load for a handful of visible strings; lazy getters bring that to 0 at import and evaluate only the visible tab's strings on first use, with byte-identical output.
- **Formatting reuses interned option shapes** — the formatter cache no longer serializes a fresh options object on every call while still resolving the locale per call: `formatRating` 330 → 199 ns, `formatDate` 646 → 458 ns, `formatTimeAgo` 724 → 544 ns, output identical across en/pl/de.
- **Card badges evaluate each message once** — duplicated `m.*` calls are hoisted per render (continue-watching card 24 → 23, poster badges 5 → 3) with identical badge text.
- **Pages paint their hero before the sections below it** — the person and collection pages no longer wait for filmography/timeline: person hero 988 → 379 ms and collection hero 1,288 → 378 ms (timeline 1,288 → 983 ms) with a 900 ms-delayed secondary section, and the collection page makes 2 → 1 item requests (−812 B) because the wrong-sort default fetch is gone. Final DOM identical.
- **Discovery shelves below the fold wait for the viewport** — the second shelf wave no longer starts while it is off screen: without scrolling, 3 → 0 requests and 5,926 → 4,761 B; scrolling through fires the same requests as before with an identical final DOM.
- **Library filters start with the grid** — facets and genres are requested when their first consumer can render instead of one gate later: with the libraries response delayed 800 ms, request start moves 884 → 366 ms, same request count and bytes, grid paint unchanged.
- **The playlist header reads one playlist** — `playlists.get(id)` replaces the list fetch plus client-side filter: header 986 → 389 ms with the old list delayed 900 ms, 1 → 0 list requests on the route, 3,309 → 3,071 B, and the not-found state is unchanged.
- **Details loads section by section** — the Details page no longer calls the composite `details-view`: hero, actions, smart play, progress, rating, seasons/episodes, movie versions and the history dialog each own a granular query (the history dialog fetches seasons only when opened). With a secondary section delayed 800 ms the hero paints at 390 ms instead of 976 ms, bytes before hero paint drop 2,475 → 1,264 B, and the details-page chunk shrinks by 1,861 B. Total requests rise by design (+6 TV / +4 movie, per-section reads) while nothing before hero paint increases.
- **Season watched dots ride the seasons request** — the season picker downloaded the whole-series episode index just to count watched episodes per season (one request per 500 episodes, repeated page by page); the seasons request now asks for the server's per-season progress counts with it, so a series view makes 0 episode-index requests for the dots and only the open season's episodes load. The dots render identical counts.
- **Playlist and notification actions show their result before the server answers** — removing a playlist item filters the row out of the cached page and marking all notifications read flips the unread state immediately, both restored on error: with the mutation and refetch delayed 400 ms each, the row disappears at 15 ms instead of 834 ms and the read state shows at 15 ms instead of 831 ms, the success toast follows at 426/431 ms instead of 838/830 ms, and a failed request returns the exact previous DOM. The mark-watched toast now precedes the invalidation (976 → 586 ms under the same delay) with the badge timing unchanged.
- **Heavy dialogs and admin tabs warm on intent** — hovering or focusing the identify, refresh, offline and reassign triggers (card menus, media-file headers, the Details header menu) and the worker tabs starts their lazy chunk before the click: with the chunk delayed 400 ms, identify hover→click drops 436 → 308 ms and the worker Activity tab 429 → 307 ms, while a click without hover is unchanged. The trade is explicit: hovering an intent item without clicking downloads its chunk once per session (0 → 1 identify + 1 refresh chunk on a three-item sweep), and items without an intent load nothing.

- **The root chrome stops re-rendering on navigation** — the two display flags, the command-palette launcher and the realtime provider subscribed to the whole location just for a boolean; they now select only the public/session boundary, and the realtime connection gate and the maintenance card became their own leaves. Every location publish (search-only commits and pathname navigations alike) executes 0 of the five root bodies instead of 1 each, and the manifest is still requested only on signed-in routes (0/0/1 requests on login/setup/dashboard).
- **The admin sidebar and header re-render only their changing leaves** — active state and the worker/analytics badges are per-item leaves, so a settings-tab click executes no sidebar body, no group and no header shell (was 1 body + 6 groups + 27 items), a pathname navigation executes only the two items whose active state flips, and a stats poll touches two badge leaves instead of the whole tree. The DOM stays identical (active classes, aria-current, badges).
- **The web navbar computes its entries once** — the navbar, mobile sheet and bottom bar each rebuilt the entries and re-subscribed the viewer, libraries and hidden pages (2 computations per publish); entries are now computed once, active styling comes from the router's `Link` state, and the three CSS-hidden representations mount only at widths that show them. A search-only publish executes 0 navbar bodies (was 4–5) at 1280 and 390 px, a pathname navigation executes only the links whose state flips, and the visible anchors are unchanged.
- **The admin dashboard paints each section from its own data** — the page no longer waits for stats and libraries together: header, KPI and resources gate on stats and the storage breakdown on libraries, each with its own skeleton, error state and retry. With libraries delayed 800 ms the KPI paints 794 ms before storage (re-run 672 ms) instead of at the same time; final DOM and request counts are identical.
- **The shell reads viewer slices instead of one composite** — the navbar entries, profile menu, admin and user sidebars and the admin guard subscribe to the navigation or permissions slice they use, not the whole viewer object, so a composite viewer refetch no longer re-executes the entire shell (all 27 sidebar items among it): with the composite invalidated, the migrated sites execute 0 times and no extra request is made. Cards keep the composite, whose per-observer cost stays below the measurement floor.
- **The user area chrome re-renders only its changing leaves** — the user layout and sidebar subscribed to the whole location and to the composite viewer; active menu items, the page title and the notification badge are leaves now. A search-only publish executes no shell body (was 2 layout + 2 sidebar executions), a pathname navigation only the title leaf and the two items whose active state flips, and a badge change only its badge leaf. The aside DOM is byte-identical at five snapshots and the titles are equal.
- **The collection editor fetches its items once** — the items request fired under the default release-date sort before the collection arrived and then refetched with the real sort mode; it now waits for the collection. For manual, alphabetical and recently-added collections that is 2 → 1 requests, with an identical final DOM and no change for release-date collections.
- **List and range changes keep the previous page on screen** — watchlist, curation findings, insights, analytics and admin resources keep the previous data while the next page or range loads, so a transition no longer blanks the section: with the endpoint delayed 800 ms, skeleton/spinner nodes during the transition drop to 0 (watchlist 41, insights 4, resources 5, curation and analytics the whole section) with request counts and the final DOM unchanged. The analytics header, period tabs and live activity and the resources window toggle stay visible while loading, and the header now paints above loading and error states on analytics, downloads and settings too.
- **Trickplay artifacts no longer claim to be empty while loading** — the artifacts section rendered its "no stored artifacts" state before the first response, then popped to the table; it shows a spinner while loading. With the artifacts delayed 900 ms the empty text is absent through the load and the table appears at settle, byte-identical to before.
- **Cards read viewer slices instead of the composite** — the card actions, person, collection and media-file cards subscribe to the permissions or navigation slice they use. On a 40-card grid with the composite invalidated, the composite's card observers drop from 40 to 0 and card executions from 80 to 0, so the fan-out now scales with mounted cards only through the slice each card actually reads.
- **Failing background polls back off** — with the global single retry a retryable failure settles at 2 attempts, so a `stopAfterFailures: 3` cap never fired and every status poll kept its full cadence through an outage. Opted-in polls now wait 30 s after a failed cycle and return to their cadence on the first success: over 60 s of HTTP 500, downloads make 84 → 8 requests (−90.5%) and logs 56 → 8 (−85.7%), recovery takes ~3 s and the healthy cadence is unchanged.
- **Plugin slots subscribe to one boolean** — every slot host read the whole location, so each location publish (search-only changes included) re-executed its body at every mount site. It now selects only whether the path is excluded: with a fixture contribution mounted, host-body executions per publish drop 2 → 0, and the slot DOM is byte-identical.
- **Taxonomy pages paint their titles before the entity header** — the titles section was nested inside the genre/keyword/company header query, so it waited for the slower of two parallel requests. It now follows the metadata query alone while the header keeps its own skeleton: with the entity endpoint delayed 800 ms the titles heading paints at 594 ms instead of 1200 ms and the first card at 746 ms instead of 1200 ms, with identical counts and a byte-identical final DOM.
- **Admin editor pages paint their frame immediately** — each editor returned a centered spinner until its query settled, so the back link and title appeared only after the full delay. The static frame (back link, title, inert section skeleton) now paints at shell mount with the spinner standing in for the data region: with the query delayed 900 ms the first title sample moves from 1807 → 863 ms on the artwork page and 1651 → 990 ms on library edit, CLS is unchanged (Δ0), and the settled DOM and request counts are identical. The reidentify page no longer waits for its media and library reads together.
- **Search cards preload only on intent** — the search result and external catalog cards were the last card links that preloaded their route on any hover; they now use the same 250 ms intent gate as every other card. A 150 ms-dwell sweep over 10 cards fetches 0 scripts instead of 14 (282,171 B), a 700 ms dwell still preloads, and clicking still lands on the title page with an identical settled DOM.
- **The settings page loads only the tab it opens** — the settings chunk carried every tab's labels (76.6% of its bytes) and the whole translate-error catalog for one call site, so a cold /admin/settings decoded 1,999,160 B. The tab panels and their label slices now load on first visit and the error catalog is fetched on demand: 54 requests / 1,999,160 B → 51 / 1,409,762 B (−29.5%), the settings chunk 391,407 → 81,564 B, each tab fetches exactly one script (2,931–56,463 B) when opened. Search still filters the active tab with identical panels, and the settled DOM is identical on all 13 tabs.
- **Downloads, library scans and transcodes update over realtime instead of polling** — download progress and state changes, scan start and progress, and transcode progress arrive as realtime events (the transcode payload writes the session cache directly), so the steady-state polls are gone: the downloads list and per-job status at 1.5 s (40 requests/min), library scan progress at 2 s (30/min) and transcode progress at 5 s (12/min) now make 0 requests while healthy. A slow 30 s retry remains only after repeated fetch failures, and the reconnect and resync refetches cover a dropped socket.
- **Worker operations update over realtime instead of polling** — operation creation, progress, completion and failure arrive as realtime events, so the operations list (5 s poll, 12 requests/min), the active-operations badge (3 s while running, 20/min; 15 s idle) and the single-operation header (5 s, 12/min) now make 0 requests while healthy; a slow 30 s retry remains only after repeated fetch failures. The per-job lists keep their gated 5-second poll while jobs run, because per-job percent is not carried by the progress event. Resource alerts and rescue-state changes likewise refresh the resources view immediately.
- **Filtered deep links prefetch what they show** — route loaders used to prefetch the unfiltered default list and the page then fetched the filtered one anyway (2 list requests where 1 suffices); the loaders now build the query from the validated URL search — admin users, media and metadata, and the library grids — so the mounted page reuses the prefetched response (1 request) on a cold filtered link.
- **Every remaining card preloads only on intent** — 18 links across 15 files (collection, person, history, playlist, upcoming and search cards, genre/company badges, the continue-watching shelf and its play button, the admin cards and the library list) preloaded their route on any mouseenter. They now share the 250 ms gate: a 150 ms sweep fetches 0 scripts and 0 API requests at every site (baselines 1–21 scripts and/or 4–16 requests; genre badges 10 scripts / 121,803 B, continue-watching 8 / 143,787 B), a 700 ms dwell still preloads and clicks land, with identical settled DOM.

# v1.6.1

### Fixes

- **The studios page lists every company** — it showed only the first 100 and counted those as the whole catalog; it now loads the rest with a "Load more" button and reads the real total.
- **Remote play, pause and seek show up right away** — the player sends a heartbeat as soon as it pauses, resumes or finishes a remote seek, instead of waiting for the next 10-second tick, so remote controls (the web remote and the mobile app) reflect the new state within about a second.
- **The player controls hide again after every play and resume** — pausing and resuming with a click or a key without moving the mouse left the controls on screen until the next mouse move, because the hide timer was armed by the handler that ran while the player was still paused. The timer now follows the player state: starting or resuming playback shows the controls and hides them after 3 seconds, a paused player, an open shortcuts or diagnostics panel keeps them, and hovering them holds them until the next movement.
- **Closing the tab frees the playback slot** — closing or reloading the player tab now releases its playback session right away, with a request that survives the page teardown. The slot used to stay taken for 90 seconds, so the next title could hit the stream limit. A page that goes into the browser's back/forward cache keeps its session.
- **Releasing a long press does not toggle the controls** — on a touch screen, holding the picture for the 2× speed boost and letting go counted as a tap and showed or hid the controls. A press held for half a second or more is no longer a tap.
- **A held key acts once** — holding Space, K, F, M, C, P or N repeated the action many times a second, so playback, fullscreen, mute or subtitles flickered. Only the seek, volume, speed, frame step and subtitle delay keys keep repeating while held.

# v1.6.0

### Features

- **Library icons** — the admin library form has an Icon field. Choose one of about 120 built-in icons, searchable by name and by keyword, or upload your own PNG, WebP, JPEG or SVG up to 256 KB; a new library takes its uploaded icon once it is saved. Without a choice a library uses the default icon for its type. The icon appears in the admin library list and, for libraries without artwork, in the navigation menu.
- **Quick connect shows the device before it is authorized** — the page reads the device that started a code and shows its browser and operating system (the full user agent is in a tooltip), its network address and when it started. Approving the code then needs a separate confirmation, "Yes, it's my device — sign in". A code the server no longer knows shows the invalid code message, and a pairing screen whose status check comes from another network than the one that started it says the device must be on the same network.
- **Host names and plugin role settings** — the admin settings show `network.allowedHosts`, a comma-separated list of host names the server answers to (empty keeps the host check off), and `auth.pluginRoleClaims`, which lets a plugin sign-in grant the administrator role only when it is turned on. The local network trust setting now says it is off by default.

### UI

- **Duplicate playlist title notice** — adding a title a playlist already holds shows "This title is already on this playlist." as an info toast instead of the generic add error.
- **Update confirmation without a typed word** — installing or rolling back a server or web UI update, and the combined server and web UI install, asks for confirmation with the release facts and a warning, and the accept button applies it. The Updates page no longer asks to type a confirmation phrase; settings and database restore still do.
- **Continue watching card click** — clicking a card opens the title's details page. The round play button in the middle of the card starts playback, with its own label for keyboard and screen reader users, and so does the Resume item in the card's menu.
- **Continue watching actions** — the hover icons and the context menu offer the same actions on each card. A visible card has Remove from Continue Watching, which moves the title to the paused list and shows an Undo toast; its Reset progress action is gone. A paused card has Restore to Continue Watching and Remove progress, which clears the title's progress and removes it from the paused list, so a paused title can now be removed.
- **Top 10 numerals** — the Discover page's Top 10 row is a carousel. Each rank is an outlined numeral beside its poster, with the numeral's baseline on the poster's bottom edge and its right side tucked under the poster's left edge, instead of a filled number over the poster's corner. Those cards show no genre chips and no TOP 10 ribbon. The posters are close to the size of the shelf posters below: at 1440 px wide a Top 10 poster was 130 px against 212 px for a shelf poster and is now 228 px; at 1920 px it is 226 px against 210 px. The numerals are smaller and follow the light and dark theme, and they are drawn as SVG strokes.
- **Discover rows scroll sideways** — every row on the Discover page (recommendations, trending, newest movies and series) scrolls horizontally with arrows and drag, like the dashboard shelves, instead of wrapping into a grid. At 1440 px a row shows 6 titles at 212 px, the same poster size as before; at 2000 px a row shows 8 titles where the grid showed 8 per row over two rows for 13 titles.
- **Remote access shows one deployment tier** — the remote-access section of the admin settings names the setup that matches the current public address: Quick (one PC on the local network, plain HTTP), Home HTTPS (HTTPS on a local name) or Remote (a domain with WireGuard). It lists only that tier's checks.
- **First-run screen lists the server's addresses** — while setup is required and no public URL is set, the setup screen shows a "Connect from other devices" box with the server's address on each local network, including its port, each with a copy button. It also says whether apps on the network can find the server automatically.
- **No frame rate badge on the playbar** — the player's progress bar no longer shows the source frame rate (for example "23.976 fps") or the "may judder" warning, which appeared on most films on a 60 Hz display and read like a performance problem. The frame rate is still listed under the video source in the playback diagnostics panel. The player no longer samples the display refresh rate.
- **Clearer interface copy** — a pass over the English strings: shorter sentences, direct wording, one term for signing in and one phrasing for errors. Keys and other languages are unchanged.

### Fixes

- **False "Web UI newer" notice** — the Updates page could report that the web UI was newer than the server while both spoke the same contract. The web build wrote only its release version (1.5.1) to `version.json`, and the server compared that with the contract it speaks (1.5.0). The build now writes the contract of its release line (1.5.0). A web UI installed before this fix keeps showing the notice until it is updated.
- **A quoted search survives the URL** — a value that starts and ends with a double quote (a search for `"matrix"`) was read back without its quotes, because the URL serializer decodes the older JSON-quoted form. Such a value is now encoded once more, so every string the router writes round-trips.
- **The player stops a reconnect loop** — when a stream kept failing, the player created and dropped sessions in a loop until the server answered 429. It now allows three automatic recoveries a minute, then shows the error with a Resume button; playback past three seconds resets the count, and Resume always tries again.
- **Admin tab title and breadcrumb on Derivatives and Curation** — both pages showed "Dashboard" in the browser tab and the breadcrumb. They now show their own names.
- **Tab titles on studio, genre, keyword, collection and person pages** — these pages left the browser tab titled only "ReelVault". The tab now shows the studio, genre, keyword, collection or person name, and "Studios & companies" on the studio list.

### Performance

- **Smaller font payload** — Poppins is served as woff2 only, and only the latin and latin-ext subsets the UI renders (English and Polish). The build ships 12 font files totalling 78 KB instead of 36 files totalling 717 KB, and the stylesheet drops 2.9 KB. Every browser the es2022 build supports reads woff2, so a modern client requests the same glyphs as before.
- **Type-check cache out of the deployable build** — `tsc` wrote its 2.3 MB incremental cache to `dist/tsconfig.tsbuildinfo`, which every deploy carried as a dead file. It now lives under `node_modules/.cache`, taking 2.3 MB off the build output.
- **Cheaper image URLs** — a poster's source, placeholder and srcset are built without parsing a `URL`, the API base is resolved once per srcset instead of once per candidate, and the per-profile width limit is cached by its stored value. Building one poster URL runs 1.32M ops/s instead of 843k (+56%) and a fill srcset 315k instead of 133k (2.4×) on Bun 1.4.5.
- **Lighter runtime dependencies** — `next-themes` is replaced by a small in-repo theme provider (localStorage + matchMedia + the class on `<html>`), `react-intersection-observer` by a native `IntersectionObserver` hook, and `qrcode.react` by `uqr`; the QR component renders the same module grid. The production build drops from 7,871,988 to 7,864,231 bytes of JavaScript (−7,757 bytes, −0.10%) with the same 745 chunks, and the eager preload set stays at 17 chunks (577,168 bytes) in `dist/index.html`.
- **Lighter first load** — the maintenance progress card, shown only while a library scan, backup or update runs, loads on demand instead of with the app shell. The first-load JavaScript drops from 253 KB to 203 KB gzip (219 KB to 175 KB brotli) and from 18 files to 15, because the progress bar no longer pulls the dialog primitives into the first paint. Measured on `dist/` from `bun run build`, summing the files `index.html` preloads.
- **Signed-in pages stop loading code they do not use** — the notification bell, the reason shown on a disabled details action and the media file card looked their messages up in the full error catalog, which holds every message in every language (63 KB brotli), so every dashboard and details page downloaded it. They now read a small core catalog (`translate-core.ts`: memory and disk alerts and the server's action reasons) and the full catalog loads only on screens that show an arbitrary server error. The plugin slot host and the details and admin-plugin tab hosts loaded their renderer (the schema surface plus menu and tab primitives, about 25 KB brotli) even when no plugin contributed anything; they now read the plugin manifest first and load the renderer only for a slot or tab that has a contribution. Measured cold on a simulated 200 KB/s link with 150 ms latency: the dashboard transfers 503 KB brotli instead of 604 KB and the details page 549 KB instead of 646 KB, and the first-load JavaScript stays at about 203 KB gzip.
- **A third of the requests per page** — the build copied every small module shared by two lazy pages (a message key, an icon, an input) into a file of its own, so the dashboard needed 230 requests and the details page 241, most under 1.5 KB. On a high-latency link each one costs a round trip, and `Bun.serve` without TLS speaks HTTP/1.1, which runs about six at a time. Shared chunks under 8 KB of source are now copied into the pages that use them (`experimentalInlineCommonChunks`, style modules excluded), so the dashboard takes 67 requests and the details page 77 for about the same bytes (561 KB brotli instead of 572 KB, and 608 KB instead of 583 KB). Cold on a simulated 200 KB/s link with 150 ms latency the dashboard has its data after 3.8 s instead of 7.7 s, and the details page finishes in 4.7 s instead of 8.2 s. The cost is a `dist` folder 30% larger (16.3 MB instead of 12.5 MB with the `.br` and `.gz` siblings), because the copied code is stored once per page that uses it.

# v1.5.1

### Features

- **Playlists** — a Playlists page lists the profile's playlists, with create, rename and delete. A playlist page shows its titles in order, lets you drag them into a new order or remove them, and says how many titles the profile's rating limit hides. Movies have an Add to playlist menu beside the watchlist button, and episodes and movie cards have the same action in their context menu.
- **Chromecast casting** — a Cast button in the player sends the current playback to a Chromecast device, which streams it from the server while the player shows the device's play, pause, seek and stop controls. Stopping the cast returns to the player, paused at the device's position, and saved progress follows the device while casting. The button appears only when casting is enabled on the server and a device is reachable from a secure (HTTPS or localhost) page.

- **Title card menus** — the right-click menu and the poster's more-options menu both offer Add to playlist (movies), Mark as unwatched on watched titles, and Open in new tab; the Enter hint now sits on Details, which is what Enter opens. Removing a title from the watchlist and removing a title from a playlist show an Undo action in the toast (an undone playlist title returns at the end).
- **Confirm before resetting progress** — resetting watch progress from the details menu, an episode menu or a Continue watching menu asks first, like the button already did.
- **Admin filters survive navigation** — the People page (search, page) and the Libraries page (search, type, sort) keep their state in the URL, so Back and refresh restore it.
- **Marker file ID on mobile** — the marker cards in admin have a Copy file ID button, as the desktop table already did.

### UI

- **Title spacing on details** — the original title sits a little lower under the title, so the two lines no longer touch.
- **Quieter paused titles** — the paused shelf on the dashboard is a small toggle under Continue watching, lined up with the cards, instead of a full-width bar.
- **Artwork page tabs and staged choices** — the Title artwork page opens with a Posters / Backdrops switch that shows the counts of each type and displays one grid at a time, preselecting the type of the slot you clicked. Clicking an image marks it as the pending poster or backdrop instead of saving it; a preview strip above the tabs shows the saved poster and backdrop, with a Not saved badge and a Reset control on each pending choice. Save changes applies the pending poster and backdrop together, and Discard clears them. Leaving the page with unsaved choices asks first. Poster cards are smaller and denser (up to 8 columns instead of 4), and backdrop cards use 16:9 with up to 4 columns.

### Fixes

- **Library scroll position on Back** — returning to /movies or /series sometimes landed on the top or on a different row. The router restores the scroll once, so a grid that was shorter at that moment (evicted after 10 minutes, or card placeholders taller than the real cards) moved the target. The loaded pages are now kept for 30 minutes and cards reserve the height they had last time.
- **Smart download section hidden while downloads are off** — a series page no longer asks the server for a smart download plan when downloads are turned off, so it no longer shows a failed section with a retry button.
- **Sharper posters and backdrops** — when an image request named no quality, the server encoded it at quality 60, re-encoding the already-lossy stored copy (q75) a second time. Display requests now ask for quality 85. On a synthetic 1000 × 1500 poster scaled to 828 px, the mean pixel error against the stored copy fell from 3.48 to 2.33 (−33%), and the file grew from 17.4 KB to 36.5 KB.
- **Full-width backdrops keep their resolution** — the default image quality limit was 1500 px, so backdrops were stretched on screens wider than 1500 device px, and the srcset dropped its 1920 px candidate. The default is now 1920 px (Original), the largest backdrop the server stores, and the 1920 px candidate is back. On a 1920 px-wide display at 1x, the backdrop is 1:1 instead of stretched 1.28×.
- **Title pages open at the top** — a title page opened from a scrolled list or dashboard could start at the previous page's scroll offset. Title pages now reset to the top when mounted, and switching from one title to another mounts a fresh page at the top. List pages keep their scroll position on back navigation.

# v1.5.0

### Features

- **Quick Connect links** — QR codes carry the code in the URL fragment: `#code=` for a code to approve on a signed-in device, and `#redeem=` for a voucher that signs a second device in. Browsers do not send the fragment to a server. A pairing link opened while signed out asks for sign-in first, then returns to the page with the code filled in for approval. A voucher link opens the code login with the code filled in. Older `?code=` and `?redeem=` links still work. A pairing code kept across the sign-in is held in this browser tab for up to ten minutes, and the sign-in redirect does not carry it in the address.
- **Install the server and web UI together** — when both have an update, the Updates page installs them under one confirmation. The preview shows each version as from → to, the API contract, the disk check and the active streams. When streams are playing it warns first, and confirming restarts the server, which ends them.

### UI

- **Full-width admin and account pages** — the admin panel and account pages use the full window width beside the sidebar, with the same side gutters as the browse pages and no maximum width. Their content is laid out in grids: the dashboard shows four stat cards in a row from 1024 px and three panels side by side from 1280 px, each as tall as its content, libraries sit in two columns from 1280 px and three from 1536 px, admin settings rows split into two columns on wide screens, the account settings, security and playback forms use two columns from 1536 px, the profile form puts its name, policy and PIN fields in three columns from 1536 px, and the user detail page places the account beside its profiles from 1536 px.
- **Visible admin page titles** — the admin pages that use the shared page header show their title again, as a compact heading beside its actions. On the Users and Settings pages the filters and the settings toolbar sit on their own row under the title instead.
- **Admin text size** — descriptions and stat labels in the admin panel are 14px instead of 12px.
- **Compact account and search headers** — the page title is smaller and the divider line under the header is gone. Account page descriptions are 14px, down from 16–18px.
- **Search page** — the header is compact, and the page no longer fills at least the full screen height, so the footer follows the results. Filter chips use the standard size. The "show titles from external catalogs" switch moved from the filter row into the page header, and the idle prompt is an inline hint instead of a dashed box.
- **Search without keywords** — keywords are no longer a result type or a filter on the search page, and the command palette's search does not list them. A search, including "All", returns titles, people, collections, genres, companies and episodes. Keyword pages and the keyword links on title pages still work.
- **12px minimum text** — the library initials in the navigation, the poster ribbon labels, and the "up next" and spec labels on title pages were 9.6–11px and are now 12px.
- **Title size on wide screens** — title pages keep the standard title size on screens 2000px wide and above instead of growing to 72px.
- **Quick Connect page** — no page heading, subtitle or steps. A top bar has a back link on the left and the logo centered. Signed in, two blocks of equal weight sit side by side from 768 px and stack on narrower screens: one takes the code shown on a TV or another screen and presses Connect; the other shows a 240 px QR code with the code, a copy button, a countdown and a New code button, made when the page opens. Signed out, the page shows the pairing QR code (240 px) with a New code button, or switches to the code entry form. The sign-in page's pairing screen has the same layout: a top bar with a back control and the logo, then the 240 px QR code (up from 160 px) and the code with its countdown, with no heading or steps.
- **Updates panels** — from 1024 px each component's actions sit beside its release notes and last error instead of stacking under them, so the panel uses its full width.
- **Updates page contract state** — the Updates page shows whether the server and the web UI speak the same API contract: compatible, web UI older, web UI newer, or update in progress. A web UI older than the server shows a notice with one action: update the web UI, or both components when both have an update. A web UI newer than the server shows a warning and keeps working.
- **Quick Connect code routing** — a pairing code entered on the sign-in code form continues to approval with the same code, and a login code entered in the approval box waits for the user to confirm the sign-in before it redeems on this device.
- **Admin settings labels** — the cast, LAN discovery, discovery port and push notification settings have a name and a description instead of the raw setting key.
- **Update, cast and push messages** — the server's contract mismatch, rollback failure, cast link and push notification refusals show their own messages in English and Polish.

- **Library image on create** — the new library form has a library image section, as the edit form does. A picked image shows as a preview and uploads once the library is saved; removing it before saving drops it. Before, an image could only be added from the edit page after the library existed.

### Fixes

- **Quick Connect codes are 8 characters** — the code field stopped at six characters, so the 8-character codes the server issues could not be entered. Codes are shown as XXXX-XXXX and count as complete only when all eight characters are present. The field also drops 0, 1, I and O, which the server never issues.
- **Quick Connect status errors** — when the status check is refused (for example, too many requests or access denied), the Quick Connect page shows the error with a Try again button instead of waiting for approval. Try again checks the same code at once. A code the server no longer knows is shown as expired. The sign-in page's pairing view does the same.
- **Errors in Polish** — network, timeout and unknown errors show their Polish text wherever the app shows a request error, instead of the SDK's English message.
- **Screen reader labels on the pairing screens** — the pairing QR code is announced as "Scan QR code", the placeholder shown before a code is issued is hidden from screen readers, and the pairing status is one live region, so a change in it is announced once.
- **Contract mismatch blocked the app** — in 1.4.0 any difference between the server's and the web UI's API contract blocked the app after a reload, with no action to take, including when the web UI was newer than the server. Now only a server newer than the web UI, or a contract that cannot be compared, blocks the app, and the blocking screen offers Update web UI. A newer web UI keeps working.
- **Up to date shown for an unknown version** — when the latest release was known but the installed version was not reported, the Updates page's status badge and install button said "Up to date" while the version card showed the version as unknown. The check looked only at the release data. Both now show that the version is unknown, and the install button reads "Version unknown".

# v1.4.0

### Features

- **Collection search, sort and title-count filter** — the Collections page searches by name, sorts A–Z, Z–A or newest first, and filters to collections with 2, 3 or 4 or more titles. Search and sort run on the server, and the view lives in the URL, so reloading or going back keeps it. A filter with no match shows a message and a clear button.
- **Settings in separate pages** — `/settings` is split into Profile, General, Playback and Danger pages. A section list sits beside the content (above it on phones), and search narrows the list to matching sections. `/settings` opens Profile.
- **Library images** — each library can have an image that is uploaded, replaced or removed in the library editor. The navigation and library list show it, with the library's initials as the fallback.
- **Plugin contributions and consent** — the plugin page lists what a plugin declares and registers (routes, events, jobs, providers and more), with its storage and HTTP quota use. It is read-only and never shows configuration values or secrets. Admins can approve or revoke a plugin's consent there.
- **Plugin components in dashboard sections** — plugins can add declarative components to dashboard sections and other inline slots without shipping a custom element.
- **Plugin slots in the player** — plugins can add an overlay above the video and a control in the player footer. They receive live playback state and can play, pause, seek, change the rate and set the volume.
- **Server-driven actions** — play, download, edit, refresh, identify and manage buttons follow the server's decisions. A refused action is disabled and shows its reason, for example "last admin" or a pinned plugin.
- **Review queue and merge/split tools** — the Curation page is now a review queue for files a scan could not ingest, suspect metadata matches and decode errors. Findings can be ignored or restored, and a file without a match can search providers for candidates. Metadata details gain merge and split dialogs that preview counts, conflicts and new paths before anything is written.
- **Local videos library type** — library forms offer the `local_videos` type, with an explanatory note and its own filter and card treatment. Movie and series libraries are unchanged.
- **Restore preview and offsite targets** — backups preview the manifest, row counts, migration direction, free disk space and stream block before restoring, and path mappings can be edited. The database page lists offsite targets with test and run actions.
- **Watchlist filters on the server** — search, type, sort and page live in the URL, so reloading or following a back link keeps the same view.
- **Universal search** — one search page covers movies, shows, people, collections, genres, keywords and companies. Result types are filters in the URL, and paging comes from the server. The external plugin catalog stays a separate opt-in section.
- **Profile policies** — each profile picks one administrator-defined policy, or none, instead of a kids switch. A new Profile policies page creates and edits policies, using rules the server defines, so plugin rules appear without a website update. Leaving a switch-locked profile asks for the target's PIN unless both use the same policy.
- **Announcements** — administrators can configure a dismissible announcement with a link. It stays hidden for a viewer until a newer announcement replaces it.
- **Notification preferences** — profiles choose notification categories and quiet hours. Administrators configure channel delivery and limits. Notification text is translated for every server template, including library and episode digests and backup alerts.
- **Continue Watching sorting and pins** — sort by last played, title or date added, pin titles to the top, and keep paused titles in their own section with a restore action.
- **Title history on details** — the details page lists the days a title was viewed. Viewers can add or remove a viewing with its date.
- **Watch-history export** — the History page exports the active profile's history as CSV or JSON, with optional date bounds.
- **Downloads manager** — downloads are grouped by series and support multi-select. Automatic cleanup shows a preview first, and single downloads can be pinned. Details and Downloads show the smart-download plan for a series' unwatched episodes.
- **Player seek and display controls** — configurable seek steps, paused frame stepping, a saved aspect mode and a source frame-rate readout with a judder hint.
- **Chapters in the player** — chapter ticks and the current chapter appear on the playbar. Previous and next chapter buttons jump between chapters, and a drawer lists every chapter with optional thumbnails every 5, 10 or 30 seconds.
- **Scrub previews and TV remote seek** — the playbar offers filmstrip, single-frame, nearby-prefetch and pause-while-scrubbing previews. On TV, left and right seek 10, 30 or 60 seconds, or jump one chapter.
- **Configurable time labels** — the elapsed, remaining, total and end labels can be chosen per profile.
- **Subtitle behavior** — subtitles can turn on when audio is muted and off again when it is unmuted. Right-to-left text and script fallback fonts are supported.
- **Audio language mode and subtitle delay** — each profile sets an audio preference (profile language, original track, or pinned per title). Subtitle delay is saved for one file or a whole series.
- **Details view preferences** — profiles choose which details sections appear and the order of the metadata lines. A spoiler-free mode hides summaries and episode synopses until they are revealed.
- **Display preferences and onboarding** — each profile can set interface scale, an accent palette, image resolution and a quality limit. The first-run wizard includes a create-profile step, and user settings have a search field.
- **Season progress shortcut** — a season menu action marks episodes up to the last watched one, and the `w` key does the same.
- **Player accessibility** — player controls have labels and live announcements for keyboard and screen-reader users.
- **Player audio delay and subtitle styling** — a manual audio delay can be set in player settings. Subtitles can get a font, an outline and a scale, and raw ASS subtitles are confirmed before they are selected.
- **Track flag badges** — audio-described, commentary and flagged subtitle tracks are labelled in the track selector and on the details page.
- **Up-next queue and series progress** — the player shows the server's up-next queue and the current position in it. The details page offers previous and next episode controls and a series progress summary.
- **Upcoming calendar and random pick** — Discover has an upcoming calendar page. A random unwatched title can be picked from the command palette or Discover.
- **Remote-access diagnostics** — a settings panel shows the server's remote-access checks with translated results.
- **Library view defaults and order** — each profile keeps its library view, filter defaults and library order without changing server data.
- **Configurable home rows and command palette** — profiles choose which rows appear on the home screen. A keyboard command palette opens server-backed actions.
- **Why-this recommendations** — Discover cards explain the server's reason for a recommendation (a watched title, genre, keyword or credit) in a dialog.
- **Missed events after a reconnect** — the app remembers the last event for each profile and asks the server for events it missed. Events are applied in order. If a gap cannot be recovered, the affected data refreshes.
- **Provider rating sources** — details show each rating source the server supplies (value, votes and link), not just one combined rating.
- **Library filters** — Search, Genre, Year, a decimal Rating range and sorting stay visible. Decade, resolution, languages, duration, watch status, my rating, A–Z and grouping sit in a "More filters" panel with an active count. Every filter stays in the URL and can be removed as a chip.
- **New in the last 7 days** — the library toolbar and the notifications menu open the new-in-7-days filter.
- **Last sort and library order** — each profile remembers its last library sort and can reorder its movie and series libraries in settings.
- **Watched seasons and new-content badges** — season buttons show watched and total counts, with a check when a season is complete. Cards mark new titles and series that have new episodes.
- **Duplicate copies collapse into one version** — identical files on two mounted roots show one playable version with a "2 copies" badge and both folders.
- **Tabbed player settings** — playback, audio and subtitles, display and behavior are tabs in one dialog.
- **Older-browser support** — the supported browsers are documented: Chrome and Edge 120+, Firefox 121+, Safari 17+ and Android TV WebView 120+.
- **Server-driven lists and settings** — title browsing uses server cursors for deep pages. All-time insights show no previous period. The orphan-purge operation shows progress. Notification and update-history retention can be set in settings.

### UI

- **One typeface, Poppins** — body text, headings and the subtitle fallback use Poppins, self-hosted from the app's own origin. Figtree and Bricolage Grotesque are removed. Latin and Latin Extended woff2 downloads for a page that uses four weights fall from 90,448 B (Figtree 30,436 B + Bricolage Grotesque 60,012 B) to 53,532 B (−41%). Poppins has one static file per weight, so with all six weights (400–900) the total is 79,860 B (−12%).
- **Collections header** — the Collections page shows one heading and no longer repeats "All collections" or "N collections available" above the grid. The result count sits beside the filters as "Showing X of Y collections".
- **Subtitle and download links are named** — the serve-content, download-subtitle and download-file links now have accessible names for screen readers.
- **Full-width pages** — browsing pages, details, person and collection pages, and account pages use the full window width. Text keeps a readable measure, and the two-factor setup keeps a narrow column.
- **One page header style** — every page shows its title, a description under it and actions on the right. Small labels above titles are gone, and account pages start their content at the same distance below the header.
- **Consistent titles** — dashboard, profile picker and details titles share one display size, and hero text grows on very wide screens.
- **Shared media tile** — posters, backdrops, continue-watching cards, search results, collection cards and person portraits share one corner style. Hovering shows a thin green ring. Collection and person cards no longer use their own border and shadow.
- **Real pagination buttons** — Previous and Next are buttons with a native disabled state, not links that only looked disabled.
- **Touch-friendly controls** — small icon buttons grow to 40 px on touch screens. Poster play and menu buttons stay visible without hover.
- **Header rule spacing** — the rule under a page header sits 32 px above the tabs, filters or toolbar below it.
- **Quick connect page** — the signed-in Quick connect page is a three-step flow. "Connect a TV" asks for the code from the screen. "Sign in another device" makes its code on "Next" and shows the QR on the last step. A progress bar shows the step, and the text is 16 px instead of 12 px.
- **Opaque profile menu** — the navbar profile menu has a solid background, so page content no longer shows through.
- **Sharper collection artwork** — each collage tile requests an image size that matches its share of the card, instead of always the smallest size.
- **Collection page** — the hero starts directly below the navbar. The first title opens as a large featured card, and the rest form a 16:9 grid of up to five columns on wide screens. Each card shows its place in the order.
- **Collections heading** — the page heading changes from "Your collections" to "Collections", because it lists the collections the server builds.
- **Continue Watching cards** — the cards are smaller on wide screens: a third of the row from `lg`, a quarter from `xl` and a fifth on very wide screens.
- **Dashboard rows match the library grid** — shelves use shared section headings with a "See all" link, and posters are the same size as in the library grid.
- **Details page layout** — the hero backdrop spans the screen, while the poster and title share a centered column with the same gutters as the sections below. The hero fills at least one viewport at every width and centers its content, so the next section never peeks in. The poster scales from 280 to 480 px with the viewport, with the rating and "Your rating" under it; next to it are the title (36–72 px), original title, year, genres and actions. Below the actions, three tabs sit in the hero: Overview (the plot), Details (directors, studios, media specs, providers and keywords as small tags in a bounded column) and Ratings (rating sources). Facts are plain text. On phones, the action buttons fit in one row and the mini poster no longer leaves an empty block below the image. Cast, collections and similar titles stay below the hero, and the gap between sections is smaller.
- **Library page** — a compact header shows the kind, the library name and, when there are several libraries of a type, a tab row. A sticky filter toolbar sits under the navbar, and Genre is a multi-select filter. The A–Z filter moved into the toolbar.
- **Library grid** — six columns on wide screens, eight on the widest screens, as on the Movies and Series pages.
- **Library toolbar** — on desktop, search has a fixed width and filters sit on the same row. On phones, all filters are chips in one scrolling row.
- **Library menu in the navbar** — hovering Movies or Series opens a menu with every library of that type, plus quick links to Continue watching, Recently added, Unwatched and Most popular.
- **Readable genre chips on posters** — each poster shows its first genre and a "+N" count. Hovering or focusing the poster lists the rest.
- **Watch status on posters** — a check badge marks watched titles, and a thin bar along the bottom shows progress on a started title.
- **One rating chip** — ratings on cards, posters and heroes use a dark chip with a gold star, readable over any image.
- **Rating icons** — "Your rating" uses thumbs down, thumbs up and a heart.
- **Navbar** — the top bar, phone bottom bar and library toolbar have a solid, blurred background. Inactive links use near-white text, and the current page has one active style everywhere. The search field shows a keyboard shortcut hint.
- **Account menu on phones** — the profile, account pages, plugin entries and log out sit directly in the side menu.
- **Account security in the profile menu** — change password and two-factor settings are one click away from every page.
- **Toasts and the offline banner** — toasts appear in the bottom-right corner, and the offline banner sits above the phone bottom bar.
- **Admin editors are pages** — creating libraries, users, profiles, API keys, markers, plugin uploads and repositories, and the metadata merge, split and artwork flows use a full-page editor with a sticky summary and action bar. Dialogs are kept for short confirmations.
- **Admin page headers** — each admin page shows one title, its count and its actions. Captions that repeated a title were removed, while warnings and descriptions of what an action changes were kept. The admin top bar names the current section on every page and shows the version and update state.
- **Admin layout** — admin content uses the full window width. The dashboard shows server resources and library structure side by side, and its four KPI tiles form a 2×2 grid on phones.
- **Admin toolbars and grids** — controls in toolbars and filter rows share one height and align. The People and metadata grids use eight columns on very wide screens. Trickplay libraries are cards in a grid, and Fill missing is the primary action.
- **Admin labels in plain language** — all 174 server settings have localized labels and descriptions, enum values are readable, and status labels for workers and trickplay are translated. Examples: "Export JSON", "Check matches", "Refresh automatically".
- **Settings save row** — the save and reset actions of the settings forms sit in the same place on every page.
- **Translated plugin errors** — quota, outbound-host, profile-policy and playback-authorizer refusals show localized explanations with their values.
- **Plugin permissions panel** — the installed plugin page lists each declared capability with a short explanation, the consent status and the approver. Approve and revoke are confirmed.
- **Media-file assignment page** — "Change assignment" opens a full-width page with TMDB and library tabs, with a back link to the file.
- **Facet counts in library filters** — genre, year, watch-status and rating options show the number of matching titles from the server. Options without titles show no number.
- **Watchlist sort menu** — "Recently added", "Recently updated", "Title A–Z", "Year" and "Release date" sort on the server, so the order survives a reload or a shared link.
- **Search results** — a row of type filters narrows the results, and previous, next and page-jump controls use the server's page count.
- **One-season shows** — a show with one regular season lists its episodes directly. Specials keep their own section.
- **Policy badges** — the profile picker shows each profile's policy, and the navbar menus show what the policy limits.
- **Announcement banner** — a dismissible announcement appears in the page header and can be edited in admin settings.
- **Details badges** — details pages show HDR and audio-format badges with stream bitrates.
- **Downloads page** — items are grouped by series with selection controls, an auto-delete preview and a pinned state on completed cards.
- **Update check status** — version cards show "Update check failed" when the server has no release data, with the last check time.
- **Empty, loading and error states** — dashboard widgets, search, person, discovery, Insights, History and admin analytics use the same empty, loading and error states.
- **Admin sections** — the people and metadata lists no longer show explanatory paragraphs. Titles and counts stay.
- **Focus rings** — every control uses one 3 px focus ring, except text fields, which show focus through their border instead of a second frame around the field. Keyboard focus rings on buttons are full strength.
- **Less motion** — route cross-fades and poster animations are off, and lists no longer fade in one item at a time.
- **Brand palette** — the primary accent is a new green in the dark theme, with a darker tint for readable text in light mode. Neutral surfaces keep the green as an accent instead of tinting the whole interface.
- **Readability and accessibility** — no text is below the muted-text contrast level, colours follow the theme, every page has one `h1`, headings are not skipped, and "My list" is named consistently in Polish and English.
- **Metadata card play button** — the play button on a metadata poster was smaller than the one on continue-watching cards. It now uses the same 56 px circle with a 24 px icon as continue-watching (was 44 px, 36 px from `sm`, with a 20 px icon), added as the `icon-xl` size of the shared `Button`.
- **Collection cards** — the collection list cards use the shared media-tile hover: the inset frame replaces the border highlight, the card no longer lifts 4 px on hover, and the artwork zooms 1.03× over 300 ms (was 1.04× over 500 ms). The round play button is 56 px with a 24 px icon, as on continue-watching (was 44 px, 36 px from `sm`, with a 20 px icon).

### Fixes

- **Collection posters are sharper** — the collection hero sized its posters as a card, so each poster was upscaled from a 128 or 256 px image (about 360 px wide on a 1440 px window). The hero now requests posters at window width. Collection cards also requested too-small posters on wide screens: a 147 px tile on a 2560 px window got a 128 px image. Cards now size their posters for a 640 px card, so that tile gets 256 px.
- **Admin database tools refresh cached backup data** — optimising the database or running its integrity check now refreshes the backup list, so file sizes and status no longer stay stale after those actions.
- **Queued curation runs appear in the worker list** — starting an audit or decode check refreshes the worker operation list immediately instead of waiting for a later event.
- **Stale plugin loads cannot replace a newer element** — a plugin module that finishes loading after its host was unmounted or replaced no longer writes its error or ready state.
- **Resource alerts are translated** — `system.memory_high`, `system.memory_critical` and `system.disk_low` were missing from the runtime code map and appeared as raw codes.
- **Poster alt text and heatmap fallback** — the mobile details poster no longer uses the literal "Poster", and the insights heatmap no longer falls back to "Weekend".
- **Admin settings keep unsaved edits while searching** — the form reloads from the server only when the server values change.
- **Switching profiles refreshes playback sessions** — the previous profile's sessions no longer stay listed.
- **Subtitle edits no longer refetch the provider registry** — the admin subtitle page makes fewer requests.
- **Playback progress survives closing the page everywhere** — progress writes use the shared SDK transport with keepalive.
- **Offline reload shows the page** — a network error, timeout or server error during the startup check keeps the page rendered, so the connection state and retry stay available. Only a successful answer that setup is needed redirects.
- **Dashboard headings read as one sentence** — the two coloured parts of a split heading share one accessible name, so screen readers no longer announce "RecommendedFor you.".
- **A single 401 no longer ends the session** — the client checks the session again before redirecting to login.
- **Library paging no longer stops at 200 titles** — paging stopped at page 5. It now continues until the server reports the last page, so a 280-title library loads all 7 pages.
- **Applying a filter keeps the scroll position** — the URL update no longer jumps the page to the top.
- **Enter on a poster's controls** — Enter on a poster's play, menu or genre button activates that control instead of opening the details page.
- **Navbar hover effects** — the avatar and search icon hover effects now fire, after a wrong group name stopped them.
- **Admin artwork and person controls** — edit buttons on metadata artwork are reachable by keyboard and touch, admin person cards show a focus indicator, and the watchlist bookmark has an accessible name.
- **Discover rows have accessible names** — heading ids no longer contain spaces from translated titles.
- **One `main` landmark per page** — the dashboard and three admin pages had duplicate `main` landmarks.
- **History page description** — the description describes the page instead of repeating a "go back" sentence.
- **Rating labels follow the language** — they were computed once at import time and stayed in the first language.
- **No nested interactive elements** — buttons wrapped in links are now single links styled as buttons, for episode and file actions and profile menu items.
- **Next episode follows the server** — the player takes the next target and its label from the playback view instead of sorting up to 500 episodes in the browser, so it can no longer pick a different file than the server. Opening a series sends one request fewer.
- **Offline, expired and denied access are separate** — a signed-in user without a connection sees a connection error with retry instead of the login form. Expired sessions and denied access have their own messages.
- **Touch targets in admin screens** — audit rows and their inspector, library cards, path rows and the activity heatmap meet the minimum touch size on phones.
- **Worker countdowns show real time** — "starts in" and "remaining" showed values such as `-10767:0:27`. Pending jobs now count minutes and seconds, and overdue jobs stay at `0:00`.
- **Two-factor page has one `main` landmark** — the setup and backup-code flow rendered a second `main` inside the account layout's `main`. It is now a `div`.
- **Plugin settings buttons fit phones** — "Save configuration" and "Cancel" pushed the page to 386 px on a 375 px screen. The row now wraps.
- **Long media filenames wrap on phones** — an unbroken filename ran past the card at 375 px. It now breaks inside the card.
- **Account heading** — the account name in the heading no longer gets a trailing period.
- **Continue-watching artwork zoom** — the hover zoom on continue-watching backdrops was applied without a transition, so the image jumped to its zoomed size instead of easing in, while metadata posters animate their zoom over 300 ms. Continue-watching backdrops now use the shared `ApiImage` zoom, which animates over 300 ms (was 0 ms) and scales to 1.05× (was 1.03×).
- **Poster hover frame** — the hover and highlight frame on posters, backdrops and portraits was an outer ring with a 2 px offset, so it floated beside the artwork and left a dark gap along the edges and rounded corners. The frame is now an inset overlay drawn over the artwork, so it sits on the tile edge. Affected: continue-watching cards, metadata posters, admin metadata cards and the selected collection item.
- **Carousel frame clipping** — the tile also scaled up on hover, and in horizontal carousels (`overflow-hidden`) the scaled box was clipped at its edges, cutting off the top, bottom and side lines of the frame. The tile no longer scales; the artwork still zooms inside it.

### Performance

- **Smaller realtime frames** — the socket asks for compact envelopes. A typical notification frame drops from 357 to 202 bytes, and a 2 KB notification from 4,371 to 2,209 bytes. Reconnect and replay use the same sequence cursor.
- **Watchlist paging** — each view requests one page instead of downloading up to 20 pages (10,000 titles) for local filtering. A list of 500 titles or fewer goes from 1 request to 3, and a 10,000-title list from 20 requests to 3. Browsing a later page costs one more request.
- **Search paging** — one `/search` request per view replaces the global search plus a poster-card request (2 → 1). Changing the query or type costs one request, and browsing another page adds one. No full result list is downloaded.
- **Smaller admin media list** — the list asks for track counts instead of the audio and subtitle arrays. 50 rows go from 93,641 to 5,641 bytes (−94%), and 500 rows from 936,891 to 56,891 bytes.
- **Less JavaScript from image constants** — the image width and quality lists load from a small SDK entry instead of the full schema barrel. Pages ship about 46 KB less Brotli JS.
- **Projected composite views** — Discover, details and the admin media list request only the fields they render. The six Discover sections and the existing related-title queries stay.
- **Service-worker registration** — the registration script is deferred, so it no longer blocks HTML parsing.
- **Error catalog loads on failure** — the ~21 KB Brotli message catalog loads only when a translated error is needed, instead of with the first page.
- **Empty plugin slots** — the floating plugin overlay mounts only when a plugin contributes to it, so pages without overlay plugins skip its code.
- **Live-activity reasons** — maintenance and ended-session reasons use a small catalog. `/admin/analytics` goes from 385 → 365 KB of initial Brotli JS and from 188 → 186 requests.
- **Admin catalog grid** — the list asks only for the fields its cards render. On an 819 MB catalog the metadata view goes from 45,334 → 9,429 bytes and from 10 → 9 requests.
- **Library grid prefetch** — the route prefetch and the grid share one query, so `/movies` and `/series` no longer fetch page 1 twice. On `/movies`, API traffic drops from 28,396 → 20,213 bytes and from 15 → 14 requests.
- **Admin dashboard** — reads libraries from its composite response instead of a second request. The view goes from 30,122 → 21,101 bytes and from 9 → 8 requests.
- **Confirmation dialogs load on demand** — the confirmation and "what's new" dialogs load their code only when shown. Eager JS drops from 757,120 → 610,329 bytes raw (−19.4%), and eager scripts from 20 → 15.
- **Idle admin pollers stop** — the resources, cache-stats, ended-session and log-file queries pause when there is nothing to report. Across the four views, idle requests fall from 11 per minute to 0. Active intervals and the failure cutoff are unchanged.
- **Admin refresh actions load on click** — the per-title refresh code loads when an action is used. The static closure of `/movies` and `/series` drops from 436,604 → 427,527 bytes gzip (121 → 114 chunks), and `/details/$id` from 380,760 → 371,389 bytes gzip (119 → 111 chunks).
- **Plugin changes refresh fewer caches** — installing or uninstalling a plugin marks 8 → 4 query keys, and enable, disable, reload and pin mark 8 → 3. On the plugins page, the number of requests is unchanged, because the mounted lists still refetch.

### Performance benchmarks

Measured against a local 1.4.0 development server with a 10-title seeded catalog. Response sizes come from `curl` (JSON as sent, before client parsing). Discover uses `limit=12` with all six sections. The details view is one movie with one file and one series with two seasons of ten episodes.

| Response                                 | Before    | After     | Change        |
| ---------------------------------------- | --------- | --------- | ------------- |
| `GET /v1/discover?limit=12`              | 60,004 B  | 22,252 B  | 62.9% smaller |
| `GET /v1/metadata/<movie>/details-view`  | 9,474 B   | 4,700 B   | 50.4% smaller |
| `GET /v1/metadata/<series>/details-view` | 141,079 B | 115,879 B | 17.9% smaller |

Initial page load against the local release server and a large catalog (Chrome, 1440×900, cache disabled, Brotli transfer sizes, `networkidle` + 400 ms):

| View               | Initial JS   | Requests  | LCP          |
| ------------------ | ------------ | --------- | ------------ |
| `/movies`          | 547 → 489 KB | 250 → 236 | 464 → 460 ms |
| `/dashboard`       | 494 → 439 KB | 237 → 220 | 536 → 524 ms |
| `/search?q=star`   | 439 → 372 KB | 215 → 195 | 532 → 580 ms |
| `/admin/analytics` | 441 → 365 KB | 218 → 186 | 632 → 596 ms |

LCP stayed within run-to-run noise. The flat LCP on `/search` is noise in this run, not a systematic change.

Startup graph from `bun run build` (`dist/index.html` eager scripts and modulepreload, raw sizes from `dist/assets`):

| Startup graph  | Before    | After     | Change |
| -------------- | --------- | --------- | ------ |
| Eager JS (raw) | 757,120 B | 610,329 B | −19.4% |
| Eager JS files | 20        | 15        | −5     |

Static import closure of each route chunk (gzip level 9, measured the same way before and after):

| Route static closure       | Before             | After           | Change           |
| -------------------------- | ------------------ | --------------- | ---------------- |
| `/movies`, `/series` gzip  | 436,604 B / 121 JS | 427,527 B / 114 | −9,077 B (−2.1%) |
| `/details/$id` gzip        | 380,760 B / 119 JS | 371,389 B / 111 | −9,371 B (−2.5%) |
| `library-view` chunk (raw) | 323,482 B          | 323,482 B       | unchanged        |

Plugin invalidation fan-out, counted with one query per plugin key factory (`tests/plugin-invalidation.test.ts`):

| Plugin interaction              | Before | After | Change |
| ------------------------------- | ------ | ----- | ------ |
| Catalog install / uninstall     | 8 keys | 4     | −4     |
| Enable / disable / reload / pin | 8 keys | 3     | −5     |

### Additional measurements

- Shared page, search, surface and dialog components add about 6 kB raw to the entry chunk: 179.95 kB → 185.97 kB (gzip 56.00 kB → 58.43 kB).
- `react-doctor` score: 100 at the last measurement.

# v1.3.6

### UI

- **Separate movie and show recommendations** — Discover shows "Movies for you" and "Shows for you" rows when the server sends them, and keeps the single "For you" row for older servers.
- **Why a title is recommended** — each recommended card shows a short reason under the year, such as "More from …", "Because you watched …" or a shared crew member with the job name the metadata provider uses ("Director: …"), in the app's language.

# v1.3.5

### Fixes

- **Final playback position on close** — the progress write sent during page teardown could be cancelled, so the last heartbeat (~10 s) was the newest saved position. The write now uses keepalive and survives closing the player.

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

# v1.2.2

### Fixes

- **Stale PWA shell could break the API origin** — the service worker served the precached app shell for every navigation, so a shell cached before the server's same-origin marker existed made the client target `api.<hostname>` and its status requests were blocked by the CSP. Navigations are now network-first with the precached shell as the offline fallback, so a fresh server response (marker included) always wins when online.
- **Templated plugin `submit` paths** — the `submit` schema action sent `action.path` verbatim instead of resolving `{{…}}` placeholders (unlike `call`/`delete`), so a dialog addressing a resource by id called the wrong URL.
- **Plugin dialog data sources and field defaults** — `{{…}}` placeholders in a data-source `path` were sent verbatim (the dialog fetched a literal `/reports/item/{{context.params.id}}` URL), and `default` values referencing `{{data.…}}` were collected before the source resolved, so selects and textareas stayed empty. Paths are now interpolated and data-driven defaults are applied to untouched fields once the source loads, while user edits are preserved.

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
