import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { compression } from "vite-plugin-compression2";
import { VitePWA } from "vite-plugin-pwa";

import { noIndexArtifactProblems } from "./scripts/noindex-dist-guard.ts";
import { isSameOriginAppAsset } from "./scripts/pwa-asset-url-pattern.ts";
import { webVersionFileFor } from "./scripts/web-version-file.ts";
import { devSecurityHeaders } from "./server-security.ts";

/**
 * Writes the web client version into the build output. The server reads this
 * file to report the UI version (self-update status) — it must ride along with
 * every deployable `dist/`, including Docker and the release archives.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function packageVersion(): string {
	const parsed: unknown = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

	return isRecord(parsed) && typeof parsed.version === "string" ? parsed.version : "0.0.0";
}

/** Release builds must not inherit a contributor's local `.env` values (see release-web.sh). */
const RELEASE_BUILD_ENV = "REELVAULT_RELEASE_BUILD";

function webVersionPlugin(): Plugin {
	const version = packageVersion();

	return {
		name: "reelvault-web-version",
		apply: "build",
		closeBundle() {
			writeFileSync(new URL("./dist/version.json", import.meta.url), JSON.stringify(webVersionFileFor(version)));
		},
	};
}

// Precompressed .br/.gz siblings for every text asset — server.ts picks
// them by Accept-Encoding so LAN/WAN clients never see uncompressed JS.
const COMPRESSIBLE_ASSETS = /\.(js|mjs|css|html|svg|json|txt|vtt)$/;

// index.html is always served through the injected body in server.ts, so its
// .br/.gz siblings are never read — skip compressing it.
const INDEX_HTML_ASSET = /index\.html$/;

// Style modules must stay in files of their own: Vite's CSS plugin emits a module's CSS from every chunk that lists it.
const STYLE_MODULE = /\.(css|scss)(\?|$)/;

// Rolldown-native chunking (Vite 8): stable vendor groups, everything else
// follows automatic chunking. First match wins — `ui-button` keeps the eager
// graph (404/error screens) from pulling the whole @base-ui set.
// No "lucide" group on purpose: one merged icon chunk turned eager through the
// two icons the 404/error screens use; per-chunk placement keeps icons with
// their owners instead.
const BASE_UI_COMPONENT_DIR = /node_modules[\\/]@base-ui[\\/]react[\\/]([^\\/]+)[\\/]/;

// @base-ui sub-packages shared between primitives (floating-ui positioning,
// prop merging, render helpers) — collapse them into one `ui-base` chunk rather
// than duplicating them across every `ui-<primitive>` chunk.
const BASE_UI_SHARED_DIRS = new Set([
	"csp-provider",
	"direction-provider",
	"docs",
	"floating-ui-react",
	"internals",
	"merge-props",
	"types",
	"unstable-use-media-query",
	"use-render",
	"utils",
]);

// App modules copied into many lazy chunks by automatic chunking
// (experimentalInlineCommonChunks inlines shared modules under 8 KB source).
// Extracting the most-duplicated ones avoids redundant copies; their
// dependencies stay in their existing chunks.
const APP_SHARED_EXTRACTED = new Set(["page-header", "section-heading"]);
const APP_SHARED_MODULE_DIR = /src[\\/](?:utils|components)[\\/]([a-z-]+)\.tsx?$/;

const CHUNK_GROUPS = [
	{
		name: (moduleId: string) => {
			const stem = APP_SHARED_MODULE_DIR.exec(moduleId)?.[1];

			return stem !== undefined && APP_SHARED_EXTRACTED.has(stem) ? `app-${stem}` : null;
		},
		test: /src[\\/](?:utils|components)[\\/][a-z-]+\.tsx?$/,
		includeDependenciesRecursively: false,
		priority: 1,
	},
	{ name: "hls", test: /node_modules[\\/]hls\.js[\\/]/ },
	{ name: "router", test: /node_modules[\\/]@tanstack[\\/]react-router[\\/]/ },
	{ name: "query", test: /node_modules[\\/]@tanstack[\\/]react-query[\\/]/ },
	{
		name: "ui-button",
		test: /node_modules[\\/]@base-ui[\\/]react[\\/]esm[\\/]button[\\/]|node_modules[\\/]@base-ui[\\/]react[\\/]button[\\/]/,
	},
	// react-dom must get its own group BEFORE the base-ui groups — otherwise
	// rolldown merges it into the @base-ui chunk and the whole component library
	// turns eager (react-dom is imported by the shell, so ui-core would load on
	// first paint).
	{ name: "react-dom", test: /node_modules[\\/]react-dom[\\/]/ },
	{
		// One chunk per @base-ui primitive so a page pulls only the primitives it
		// actually renders, instead of the whole component library through the
		// first one it touches. Shared internals collapse into `ui-base`.
		name: (moduleId: string) => {
			const component = BASE_UI_COMPONENT_DIR.exec(moduleId)?.[1];

			return component === undefined || BASE_UI_SHARED_DIRS.has(component) ? "ui-base" : `ui-${component}`;
		},
		test: /node_modules[\\/]@base-ui[\\/]/,
	},
	{ name: "i18n-runtime", test: /src[\\/]paraglide[\\/]runtime/ },
	{ name: "vendor", test: /node_modules[\\/]react-dom[\\/]|node_modules[\\/]react[\\/]/ },
];

/**
 * vite-plugin-pwa injects a classic, parser-blocking script at the end of
 * <head>. It only registers on `load`, so deferring it keeps registration
 * identical while removing one request from the HTML parse path. Runs after the
 * PWA plugin's own post-transform so the injected tag is already in the HTML.
 */
function deferServiceWorkerRegistration(): Plugin {
	return {
		name: "reelvault-defer-sw-registration",
		apply: "build",
		enforce: "post",
		transformIndexHtml: {
			order: "post",
			handler(html) {
				return html.replace(
					'<script id="vite-plugin-pwa:register-sw" src="/registerSW.js"></script>',
					'<script defer id="vite-plugin-pwa:register-sw" src="/registerSW.js"></script>',
				);
			},
		},
	};
}

/**
 * Fails the build when the no-index artifacts in `dist/` are missing or unsafe:
 * the robots meta in index.html and public/robots.txt are what keep a
 * self-hosted UI out of search engines and AI crawlers, and their loss is
 * invisible in the running app.
 */
function assertNoIndexArtifacts(): Plugin {
	return {
		name: "reelvault-noindex-artifacts",
		apply: "build",
		closeBundle() {
			const dist = new URL("./dist/", import.meta.url);
			const problems = noIndexArtifactProblems({
				html: readFileSync(new URL("index.html", dist), "utf8"),
				robots: readFileSync(new URL("robots.txt", dist), "utf8"),
			});
			if (problems.length > 0) {
				throw new Error(`no-index build guard failed:\n${problems.join("\n")}`);
			}
		},
	};
}

export default defineConfig(({ command, mode }) => {
	const releaseBuild = process.env[RELEASE_BUILD_ENV] === "1";
	// Release builds ignore local .env files; only the CI environment supplies public values.
	const env = loadEnv(mode, releaseBuild ? false : process.cwd(), "");
	const rawApiUrl = env.VITE_REELVAULT_API_URL;
	const apiUrl = rawApiUrl === undefined || rawApiUrl === "" ? "http://localhost:3030" : rawApiUrl;
	const version = packageVersion();
	const configuredBuildId = env.VITE_FRONTEND_BUILD_ID;
	const frontendBuildId =
		configuredBuildId === undefined || configuredBuildId === "" ? `${version}-${Date.now().toString(36)}` : configuredBuildId;

	return {
		envDir: releaseBuild ? false : undefined,
		define: {
			"import.meta.env.VITE_FRONTEND_BUILD_ID": JSON.stringify(frontendBuildId),
		},
		plugins: [
			react({
				compiler: true,
			}),
			webVersionPlugin(),
			tailwindcss(),
			compression({
				include: [COMPRESSIBLE_ASSETS],
				// Skip tiny files (compression saves nothing and doubles the artifact
				// count) and index.html — it is always served through the injected
				// body in server.ts, so its .br/.gz siblings are never read.
				threshold: 1024,
				exclude: [INDEX_HTML_ASSET],
			}),
			paraglideVitePlugin({
				project: "./project.inlang",
				outdir: "./src/paraglide",
				// message-modules (one module per key): the locale-modules barrel is a single
				// module exporting every key, so any lazy page using any key pulls the whole
				// catalog (both locales) into one shared chunk that the entry preloads.
				// Per-key modules let the bundler place each key with its users. Static
				// imports only, so there is no dynamic-import waterfall.
				// Dev serves unbundled files, where one module per key means thousands of
				// requests per page load; locale-modules keeps dev boot fast while builds
				// keep per-key placement.
				outputStructure: command === "serve" ? "locale-modules" : "message-modules",
			}),
			// Offline / repeat-load app shell. Precache only the HTML and static icons;
			// the content-hashed JS/CSS chunks are cached at runtime as they are
			// visited (precaching all ~350 chunks would download the whole app on
			// install). Never intercept API, realtime or media requests.
			VitePWA({
				registerType: "autoUpdate",
				injectRegister: "auto",
				// The project ships its own manifest (public/site.webmanifest).
				manifest: false,
				workbox: {
					// Let the browser start the navigation fetch while the SW itself
					// starts; NetworkFirst consumes event.preloadResponse and its
					// networkTimeoutSeconds race still covers a half-open preload.
					navigationPreload: true,
					globPatterns: ["**/*.{html,ico,jpg,png,svg,webmanifest}"],
					// VitePWA defaults this to "index.html", which registers a
					// precache-first NavigationRoute that would shadow the
					// network-first route below. The precache entry stays for the
					// offline fallback.
					navigateFallback: null,
					cleanupOutdatedCaches: true,
					runtimeCaching: [
						{
							// Navigations prefer the network: the server injects the
							// same-origin API marker into index.html, so a precached
							// shell would pin the wrong API origin. Offline falls back
							// to the precached app shell.
							urlPattern: ({ request, url }) =>
								request.mode === "navigate" &&
								!url.pathname.startsWith("/api") &&
								!url.pathname.startsWith("/v1") &&
								!url.pathname.startsWith("/realtime"),
							handler: "NetworkFirst",
							options: {
								cacheName: "reelvault-pages",
								// A half-open connection must fall back to the cached shell
								// instead of leaving the user on a blank navigation.
								networkTimeoutSeconds: 3,
								precacheFallback: { fallbackURL: "/index.html" },
								expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
							},
						},
						{
							// Only this app's own content-hashed chunks: plugin UI bundles
							// also live under an /assets/ path and must not be pinned.
							urlPattern: isSameOriginAppAsset,
							handler: "CacheFirst",
							options: {
								cacheName: "reelvault-assets",
								expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 365 },
								cacheableResponse: { statuses: [200] },
							},
						},
					],
				},
			}),
			tanstackRouter({
				routesDirectory: "./src/routes",
				generatedRouteTree: "./src/routeTree.gen.ts",
				// Colocated route tests must never become routes.
				routeFileIgnorePattern: "\\.test\\.(ts|tsx)$",
			}),
			deferServiceWorkerRegistration(),
			assertNoIndexArtifacts(),
		],
		resolve: {
			alias: [
				{ find: "@/public", replacement: path.resolve(import.meta.dirname, "./public") },
				{ find: "@/client", replacement: path.resolve(import.meta.dirname, "./src/client") },
				{ find: "@/utils", replacement: path.resolve(import.meta.dirname, "./src/utils") },
				{ find: "@", replacement: path.resolve(import.meta.dirname, "./src") },
			],
		},
		build: {
			target: "es2022",
			cssCodeSplit: true,
			modulePreload: {
				polyfill: false,
			},
			rolldownOptions: {
				// Required by `experimentalInlineCommonChunks` below.
				preserveEntrySignatures: false,
				output: {
					codeSplitting: {
						groups: CHUNK_GROUPS,
						// Automatic chunking turns every module shared by two lazy pages into its own
						// file: a message key, an icon, an input. A page then needed 85-210 requests,
						// most of them under 1.5 KB, which is slow on a high-latency link. Shared
						// chunks under 8 KB of source are copied into the pages that use them instead,
						// so a page fetches about a third of the files for about the same bytes.
						experimentalInlineCommonChunks: { maxSize: 8000, exclude: STYLE_MODULE },
					},
				},
			},
			chunkSizeWarningLimit: 1000,
		},
		server: {
			port: 3000,
			headers: devSecurityHeaders(new URL(apiUrl).origin),
			proxy: {
				"/api": {
					target: apiUrl,
					changeOrigin: true,
				},
				"/v1": {
					target: apiUrl,
					changeOrigin: true,
				},
			},
		},
	};
});
