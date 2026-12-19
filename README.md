<div align="center">

<img src=".github/assets/banner.png" alt="ReelVault Web" width="1200">

# ReelVault Web

### What you see when you open ReelVault in your browser.

[![Install ReelVault](https://img.shields.io/badge/⬇_Install_ReelVault-00E676?style=for-the-badge)](https://github.com/ReelVault/reelvault#install)
[![User guide](https://img.shields.io/badge/📖_User_guide-00E676?style=for-the-badge)](https://reelvault.org/guide/website)

[![Latest release](https://img.shields.io/github/v/release/ReelVault/website?color=00E676)](https://github.com/ReelVault/website/releases/latest)
[![CI](https://github.com/ReelVault/website/actions/workflows/ci.yml/badge.svg)](https://github.com/ReelVault/website/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-GPL--3.0-blue)](LICENSE)

<table>
<tr>
<td width="50%"><img src="https://reelvault.org/screenshots/movies-grid.png" alt="The movie library as a grid of posters"></td>
<td width="50%"><img src="https://reelvault.org/screenshots/player.png" alt="The video player with its timeline and controls"></td>
</tr>
</table>

</div>

> [!NOTE]
> You don't install this separately. It comes with [ReelVault](https://github.com/ReelVault/reelvault#install).

## What you can do

- 🎬 **Browse** movies and shows with posters, filters, search (<kbd>Ctrl</kbd>+<kbd>K</kbd>) and an A–Z index.
- ⏯️ **Watch** with resume, subtitles, audio tracks, skip buttons, playback speed and a sleep timer.
- ❤️ **Keep a watchlist** and get notifications, separately for every profile.
- ⚙️ **Manage everything** as an admin: folders, users, plugins, updates and logs.
- 📱 **Use it on a phone or tablet.** The layout adapts to the screen.
- 🌍 **Read it in your language:** English, Polish, German, Spanish, French, Italian or Brazilian Portuguese.

It works in current versions of Chrome, Edge, Firefox and Safari.

## For developers

Built with React 19, Vite, TanStack Router and Query, Tailwind CSS and shadcn/ui.

<details>
<summary><b>Run it locally</b></summary>

You need [Bun](https://bun.sh) 1.5.0 or newer and a running [ReelVault server](https://github.com/ReelVault/reelvault).

```bash
bun install
bun run dev        # http://localhost:3000, forwards /v1 and /api to port 3030
```

Opening the dev server from another device on the LAN (`bun run dev -- --host`) only works when the server trusts that device: enable `network.trustLocalNetworks` in ReelVault settings or add the device origin to the allowed origins, otherwise the API rejects the cross-origin requests. Playwright reuses an already running dev server locally (`reuseExistingServer`); stop it first if it serves stale code.

</details>

<details>
<summary><b>Commands</b></summary>

| Command                    | What it does                                            |
| -------------------------- | ------------------------------------------------------- |
| `bun run dev`              | Dev server with hot reload                              |
| `bun run build`            | Build into `dist/`, with Brotli and gzip copies         |
| `bun run start`            | Serve the built app                                     |
| `bun run check-types`      | Regenerate route and translation types, then type-check |
| `bun run lint`             | Biome and oxlint                                        |
| `bun run format`           | Format with Biome                                       |
| `bun run deadcode`         | Find unused files, exports and dependencies             |
| `bun run test`             | Unit tests                                              |
| `bun run test:e2e`         | Browser E2E (Playwright, Chromium)                      |
| `bun run test:e2e:install` | Install the Chromium the E2E suite needs                |
| `bun run doctor`           | Scan React components for common mistakes               |
| `bun run i18n:unused`      | List unused translation keys                            |

</details>

<details>
<summary><b>Configuration</b></summary>

Copy `.env.example` to `.env`.

- `VITE_REELVAULT_API_URL`: the server address. It must be a full URL; a path prefix is kept (`https://tv.lan/reelvault` serves `https://tv.lan/reelvault/v1/...`). Relative values such as `/api` are rejected. You can usually leave it empty: in development Vite forwards `/v1` and `/api`, and on your network the browser finds the server on the same machine.
- `REELVAULT_API_URL`: used only by `server.ts`, the production proxy.
- `PORT` and `HOST`: where `server.ts` listens - default `3000` and `0.0.0.0`. `PORT` must be an integer between 1 and 65535; an invalid value stops the server with a clear error instead of crashing inside `Bun.serve`. `0.0.0.0` is deliberate (TVs and phones open this UI over the LAN); bind `127.0.0.1` when a reverse proxy is the only entry point.
- `VITE_FRONTEND_BUILD_ID`: set automatically by the build (generated per build unless provided); used to remember a one-time contract reload per bundle.

**Offline/PWA note:** service workers and "Add to Home Screen" require a secure context. Use `https://` (for example behind a TLS reverse proxy) or open the UI on `localhost`. Plain `http://<lan-ip>:3030` works online, but the browser does not register the offline shell there.

</details>

<details>
<summary><b>Add a language</b></summary>

English is the base. To add, for example, Dutch (`nl`):

1. Add `nl` to `locales` in `project.inlang/settings.json`.
2. Create `messages/nl.json` with the same keys as `messages/en.json`.
3. Add a label and flag to `LOCALE_META` in `src/utils/locales.ts`. The build fails until you do.
4. Run `bun run i18n`.

Audio and subtitle languages are separate: `CONTENT_LANGUAGES` in the same file.

</details>

<details>
<summary><b>Use a local SDK</b></summary>

The app uses `@reelvault/sdk` from npm. To use a local copy:

```bash
bun link                      # in the sdk repository
bun link @reelvault/sdk       # in this repository
```

After an API change, rebuild the SDK and refresh the copy. [AGENTS.md](AGENTS.md) has the exact steps.

</details>

<details>
<summary><b>Supported browsers</b></summary>

The build targets ES2022.

| Browser                                           | Minimum                         |
| ------------------------------------------------- | ------------------------------- |
| Chrome / Edge                                     | 120                             |
| Firefox                                           | 128                             |
| Safari / iOS Safari                               | 17                              |
| Android TV WebView                                | 120                             |
| Samsung Tizen / LG webOS / Amazon Fire TV / HbbTV | Best-effort TV mode, no minimum |

Firefox 128 is the Tailwind CSS v4 baseline (`@property` rules). Newer built-ins go through the fallbacks in `src/utils/compat.ts`. Mobile, touch and TV behaviour is described in [docs/mobile-and-tv.md](docs/mobile-and-tv.md).

The page sets `translate="no"` on `<html>` so browser auto-translation does not rewrite interface labels, server keys and technical values; the UI ships built-in English, Polish, Spanish, German, French, Italian and Brazilian Portuguese catalogues instead.

</details>

### Where things are

| Folder                                   | What is inside                                                   |
| ---------------------------------------- | ---------------------------------------------------------------- |
| `src/routes/`                            | Route definitions. `routeTree.gen.ts` is generated from them     |
| `src/pages/`                             | Screens: `web/`, `admin/`, `player/`, `auth/`, `setup/`, `user/` |
| `src/components/`                        | Shared components                                                |
| `src/client/`                            | Server calls, query hooks and query keys                         |
| `src/hooks/`, `utils/`, `lib/`, `types/` | Shared hooks, helpers and types                                  |
| `src/plugin-host/`                       | Renders plugin pages, dialogs and slots                          |
| `messages/`                              | Translations. `src/paraglide/` is generated from them            |

Tests sit next to the file they cover. The player (`src/pages/player/`) is timing-sensitive; read [AGENTS.md](AGENTS.md) before changing it.

Contributions are welcome: see [CONTRIBUTING.md](https://github.com/ReelVault/.github/blob/main/CONTRIBUTING.md).

## License

GPL-3.0-only. See [LICENSE](LICENSE).
