import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Source-level guards for the website. They read the sources and fail on patterns that
 * have caused security or correctness problems: raw HTML sinks outside the reviewed list,
 * dynamic code evaluation, blank-target links without `noopener`, and credentials pasted
 * into the code. Generated paraglide output is excluded.
 */

const SRC = join(import.meta.dir, "..", "..", "src");

/** Files allowed to set raw HTML, each reviewed. Empty: subtitle cues render as React nodes, never as HTML. */
const RAW_HTML_ALLOWLIST = new Set<string>();

const RAW_HTML_SINK =
	/dangerouslySetInnerHTML|\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML\(|srcDoc\s*=|srcdoc\s*=|document\.write\s*\(|createContextualFragment\(|setHTMLUnsafe\(|parseHTMLUnsafe\(/;
const INLINE_SCRIPT_TAG = /<script(?![^>]*\bsrc=)[^>]*>/i;
const RAW_HTML_SINK_SAMPLES = [
	"<div dangerouslySetInnerHTML={{ __html: value }} />",
	"element.innerHTML = value",
	"element.outerHTML = value",
	'element.insertAdjacentHTML("beforeend", value)',
	"<iframe srcDoc={value} />",
	"<iframe srcdoc={value} />",
	"document.write(value)",
	"range.createContextualFragment(value)",
	"element.setHTMLUnsafe(value)",
	"Document.parseHTMLUnsafe(value)",
];
const DYNAMIC_CODE = /(^|[^\w.])eval\s*\(|new Function\s*\(|setTimeout\(\s*["'`]/;
const SAFE_REL = /noopener|noreferrer/;
const SOURCE_FILE = /\.(ts|tsx)$/;
const TEST_FILE = /\.test\.tsx?$/;
const BLANK_TARGET = 'target="_blank"';
// Polish belongs in messages/pl.json only: source text and comments are English.
const POLISH_TEXT =
	/[ąćęłńśźżĄĆĘŁŃŚŹŻ]|\b(przycisk|myszy|sekcja|dialogi|akcyjne|nasion|filmografia|zredukowany|dostawcy|oparta|algorytmu|odcinek|ustawienia|pobieranie|wyłączony)\b/i;
const BROWSER_DIALOG_CALL = /(^|[^\w.$])(window\.)?(confirm|alert|prompt)\s*\(/;
/** The card and the details footer each stop a live stream; both confirm in the app's dialog. */
const LIVE_STREAM_STOP_FILES = [
	"pages/admin/_components/live-activity/live-stream-card-controls.tsx",
	"pages/admin/_components/live-activity/live-stream-details-footer.tsx",
];
const CREDENTIAL_PATTERNS = [
	/ghp_[A-Za-z0-9]{20,}/,
	/sk_live_[A-Za-z0-9]{10,}/,
	/AKIA[0-9A-Z]{16}/,
	/-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];
/**
 * Public-prefixed env names are inlined into the browser bundle, so a secret
 * behind `VITE_*` would ship to every visitor. The allowlist is the reviewed set
 * of public values (docs: README + .env.example); a new name must be added here
 * on purpose, and nothing secret-shaped may ever be.
 */
const PUBLIC_ENV_ALLOWLIST = new Set(["VITE_REELVAULT_API_URL", "VITE_FRONTEND_BUILD_ID"]);
const SECRET_SHAPED_ENV = /SECRET|TOKEN|PASSWORD|PRIVATE|KEY/;
const PUBLIC_ENV_REFERENCE = /\bVITE_[A-Z0-9_]+\b/g;

/**
 * Files evaluated before the first paint. The code→message catalog
 * (`utils/translate-error`, ~20 KB br) only ever runs on a failure, so it must be
 * reached through a dynamic import from these — a static import drags it back
 * into the eager startup graph.
 */
const STARTUP_FILES = [
	"main.tsx",
	"routes/__root.tsx",
	"pages/root-layout.tsx",
	"client/client.ts",
	"utils/toast-utils.ts",
	"components/router/route-error-screen.tsx",
];

const STATIC_TRANSLATE_ERROR_IMPORT = /^\s*import\s+(?!type\b)[^;]*["'][^"']*translate-error["']/m;
const STATIC_SDK_ERROR_MESSAGE_IMPORT = /^\s*import\s+(?!type\b)[^;]*["']@\/client\/sdk-error-message["']/m;
const BARE_INVALIDATE_QUERIES = /invalidateQueries\(\s*\)/;
const INLINE_QUERY_KEY = /queryKey:\s*\[/;
const BARE_ME_QUERY_KEY = /\[\s*["']me["']\s*\]/;
/** Authorization comes from the viewer: the shell, details/cards/files and their menus. */
const SHELL_PATHS = [
	"components/navbar/",
	"components/auth/require-admin.tsx",
	"routes/",
	"pages/admin/admin-layout.tsx",
	"pages/admin/_components/sidebar/",
	"pages/user/components/sidebar/",
	"pages/web/web-layout.tsx",
	"pages/user/user-layout.tsx",
];
const DETAILS_PATHS = ["pages/web/details/", "pages/web/media-files/", "pages/web/person/", "components/cards/", "components/media-files/"];
const SHELL_ROLE_CHECK = /\b(isAdminUser|user\.role\s*===?\s*["']admin["'])/;
/** Details, cards and file views must not receive a role-derived `isAdmin` prop. */
const DETAILS_ROLE_CHECK = /\b(isAdminUser|isAdmin|user\.role)\b/;

function sourceFiles(dir = SRC): string[] {
	const files: string[] = [];
	for (const entry of readdirSync(dir)) {
		const path = join(dir, entry);
		if (statSync(path).isDirectory()) {
			if (entry !== "paraglide") files.push(...sourceFiles(path));
		} else if (SOURCE_FILE.test(entry) && !TEST_FILE.test(entry)) {
			files.push(path);
		}
	}

	return files;
}

const FILES = sourceFiles();
const read = (file: string) => readFileSync(file, "utf8");
const rel = (path: string) => relative(SRC, path);

describe("source guards", () => {
	test("the source tree is actually scanned", () => {
		expect(FILES.length).toBeGreaterThan(300);
	});

	test("no Polish text in source or comments (translations live in messages/pl.json)", () => {
		const offenders = FILES.filter((file) => POLISH_TEXT.test(read(file))).map((file) => rel(file));

		expect(offenders).toEqual([]);
	});

	test("no source opens the browser's confirmation box; every confirmation is the app's dialog", () => {
		const offenders = FILES.filter((file) => BROWSER_DIALOG_CALL.test(read(file))).map((file) => rel(file));

		expect(offenders).toEqual([]);
	});

	test("both stop actions of a live stream confirm in the app's dialog", () => {
		for (const file of LIVE_STREAM_STOP_FILES) {
			expect(read(join(SRC, file))).toContain("<ConfirmAction");
		}
	});

	test("raw HTML sinks appear only in the reviewed allowlist", () => {
		const offenders = FILES.filter((file) => RAW_HTML_SINK.test(read(file)))
			.map((file) => rel(file))
			.filter((file) => !RAW_HTML_ALLOWLIST.has(file));

		expect(offenders).toEqual([]);
	});

	test("the raw HTML sink guard recognises every reviewed sink form", () => {
		for (const sample of RAW_HTML_SINK_SAMPLES) expect(RAW_HTML_SINK.test(sample)).toBe(true);
		expect(RAW_HTML_SINK.test("<div>{value}</div>")).toBe(false);
	});

	test("index.html loads no inline script, so the strict script-src 'self' CSP allows the theme boot", () => {
		const html = read(join(import.meta.dir, "..", "..", "index.html"));

		expect(html).not.toMatch(INLINE_SCRIPT_TAG);
		expect(html).toContain('src="/theme-init.js"');
		expect(readFileSync(join(import.meta.dir, "..", "..", "public", "theme-init.js"), "utf8")).toContain("localStorage.getItem");
	});

	test("no dynamic code evaluation", () => {
		const offenders = FILES.filter((file) => DYNAMIC_CODE.test(read(file))).map((file) => rel(file));

		expect(offenders).toEqual([]);
	});

	test("every blank-target link declares noopener or noreferrer on the same element", () => {
		const offenders: string[] = [];
		for (const file of FILES.filter((path) => path.endsWith(".tsx"))) {
			const lines = read(file).split("\n");
			for (const [index, line] of lines.entries()) {
				if (!line.includes(BLANK_TARGET)) continue;
				const element = lines.slice(index, index + 6).join(" ");
				if (!SAFE_REL.test(element)) offenders.push(`${rel(file)}:${index + 1}`);
			}
		}

		expect(offenders).toEqual([]);
	});

	test("no credential-shaped strings are committed to the sources", () => {
		const offenders = FILES.filter((file) => CREDENTIAL_PATTERNS.some((pattern) => pattern.test(read(file)))).map((file) => rel(file));

		expect(offenders).toEqual([]);
	});

	test("every VITE_* env name is allowlisted and none is secret-shaped", () => {
		// The root files inline env into the build too (vite.config.ts) or read it at runtime (server.ts).
		const files = [...FILES, join(SRC, "..", "vite.config.ts"), join(SRC, "..", "server.ts")];
		const referenced = new Set<string>();
		for (const file of files) {
			for (const match of read(file).matchAll(PUBLIC_ENV_REFERENCE)) referenced.add(match[0]);
		}

		const notAllowlisted = [...referenced].filter((name) => !PUBLIC_ENV_ALLOWLIST.has(name));
		const secretShaped = [...referenced].filter((name) => SECRET_SHAPED_ENV.test(name));
		expect({ notAllowlisted, secretShaped }).toEqual({ notAllowlisted: [], secretShaped: [] });
	});

	test("no bare queryClient.invalidateQueries() invalidates every cache entry", () => {
		const offenders = FILES.filter((file) => BARE_INVALIDATE_QUERIES.test(read(file))).map((file) => rel(file));

		expect(offenders).toEqual([]);
	});

	test("query keys are declared in the factory module, not inline in hooks/components", () => {
		const offenders = FILES.filter(
			(file) => file !== join(SRC, "client", "utils", "query-keys.ts") && INLINE_QUERY_KEY.test(read(file)),
		).map((file) => rel(file));

		expect(offenders).toEqual([]);
	});

	test('the bare ["me"] root appears only in the query-key factory module', () => {
		const offenders = FILES.filter(
			(file) => file !== join(SRC, "client", "utils", "query-keys.ts") && BARE_ME_QUERY_KEY.test(read(file)),
		).map((file) => rel(file));

		expect(offenders).toEqual([]);
	});

	test("the shell never checks user.role for authorization", () => {
		const offenders = FILES.filter(
			(file) => SHELL_PATHS.some((prefix) => rel(file).startsWith(prefix)) && SHELL_ROLE_CHECK.test(read(file)),
		).map((file) => rel(file));

		expect(offenders).toEqual([]);
	});

	test("details, cards and file views receive no role-derived isAdmin", () => {
		const prefixes = DETAILS_PATHS;
		const offenders = FILES.filter(
			(file) => prefixes.some((prefix) => rel(file).startsWith(prefix)) && DETAILS_ROLE_CHECK.test(read(file)),
		).map((file) => rel(file));

		expect(offenders).toEqual([]);
	});

	test("the error-message catalog stays out of the eager startup graph", () => {
		const offenders = STARTUP_FILES.filter((file) => STATIC_TRANSLATE_ERROR_IMPORT.test(read(join(SRC, file))));

		expect(offenders).toEqual([]);
	});

	test("the shared page states load the error catalog only when an error renders", () => {
		const file = read(join(SRC, "components/app-states.tsx"));

		expect(STATIC_TRANSLATE_ERROR_IMPORT.test(file)).toBe(false);
		expect(STATIC_SDK_ERROR_MESSAGE_IMPORT.test(file)).toBe(false);
	});
});

/**
 * The shared button keeps a fixed height from the small breakpoint up (`sm:h-8`, `sm:h-7`, `sm:h-9`). A bare
 * `h-auto` on a button is overridden there, so its content spills out of the box. Every class string that sets a
 * bare `h-auto` must also set `sm:h-auto`. Variant-prefixed classes such as `has-[...]:h-auto` are not counted.
 */

const BARE_H_AUTO = /(?<![\w:[-])h-auto(?![\w-])/;
const SM_H_AUTO = /(?<![\w:[-])sm:h-auto(?![\w-])/;
const STRING_LITERAL = /"([^"\n]*)"/g;

function tsxFiles(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) return tsxFiles(path);
		return name.endsWith(".tsx") ? [path] : [];
	});
}

describe("responsive-height-guard", () => {
	describe("responsive height guard", () => {
		test("every class string with a bare h-auto also sets sm:h-auto", () => {
			const offenders: string[] = [];
			for (const file of tsxFiles(SRC)) {
				const source = readFileSync(file, "utf8");
				for (const match of source.matchAll(STRING_LITERAL)) {
					const literal = match[1] ?? "";
					if (BARE_H_AUTO.test(literal) && !SM_H_AUTO.test(literal)) {
						offenders.push(`${relative(SRC, file)}: ${literal.slice(0, 90)}`);
					}
				}
			}
			expect(offenders).toEqual([]);
		});
	});
});

/**
 * Index routes only redirect to their landing page. Without `replace` the
 * redirect is pushed onto history, and going Back re-runs `beforeLoad`, which
 * redirects again — the Back button can never leave the landing page.
 */
const INDEX_REDIRECT_FILES = [
	"routes/index.tsx",
	"routes/admin/index.tsx",
	"routes/_web/details/index.tsx",
	"routes/_web/movies/index.tsx",
	"routes/_web/series/index.tsx",
	"routes/_web/local-videos/index.tsx",
	"routes/__root.tsx",
];
const REDIRECT_CALL = /redirect\(\{[\s\S]*?throw: true \}\)/g;

describe("index redirect guard", () => {
	test("every index redirect replaces the history entry", () => {
		const offenders: string[] = [];
		for (const file of INDEX_REDIRECT_FILES) {
			const source = readFileSync(join(SRC, file), "utf8");
			for (const match of source.matchAll(REDIRECT_CALL)) {
				if (!match[0].includes("replace: true")) offenders.push(`${file}: ${match[0]}`);
			}
		}
		expect(offenders).toEqual([]);
	});
});

/**
 * Every app layout starts with the skip link, and every page exposes exactly one
 * `main` landmark anchored at `#main-content` (web pages anchor their own; the
 * admin and user layouts anchor theirs). A page branch that swaps the landmark
 * out (loading, error, empty) must keep the anchor so the skip link never dies.
 *
 * The scan below is over every literal `<main>` tag in the source tree, not a
 * hand list: a new page that forgets the anchor fails here. Files whose root
 * is a standalone takeover screen (auth, player, contract block) are the
 * reviewed exceptions — they have no layout above them to skip into. The
 * error/not-found screens switch their tag to `<div>` inside a layout
 * landmark (see main-landmark-scope) and carry this same anchor in the
 * standalone variant; render tests pin that variant's anchor.
 * Branch alternatives in one file may each carry the anchor (only one renders
 * at a time); the runtime single-main cases are pinned by render tests
 * (route-error-screen, navigation-focus).
 */
const STANDALONE_MAIN_FILES = new Set([
	"components/providers/api-contract-provider.tsx",
	"pages/auth/components/auth-card.tsx",
	"pages/auth/create-profile/create-profile-page.tsx",
	"pages/auth/quick-connect/quick-connect-page.tsx",
	"pages/player/player-page.tsx",
]);
const MAIN_TAG = /<main\b[^>]*>/gs;
const ANCHORED_MAIN_TAG = /<main\b[^>]*\bid="main-content"[^>]*\btabIndex=\{-1\}[^>]*>/s;
const WHITESPACE_RUN = /\s+/g;
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;
const LINE_COMMENT = /\/\/.*$/gm;
const SKIP_LINK_LAYOUTS = ["pages/web/web-layout.tsx", "pages/admin/admin-layout.tsx", "pages/user/user-layout.tsx"];
const MAIN_CONTENT_FILES = [
	"pages/admin/admin-layout.tsx",
	"pages/user/user-layout.tsx",
	"pages/web/_libraries/components/library-layout.tsx",
	"pages/web/_libraries/components/library-view.tsx",
	"pages/web/collections/collection-by-id-page.tsx",
	"pages/web/collections/collections-page.tsx",
	"pages/web/collections/components/collection-by-id-skeleton.tsx",
	"pages/web/companies/companies-page.tsx",
	"pages/web/dashboard/dashboard-page.tsx",
	"pages/web/details/components/details-page-skeleton.tsx",
	"pages/web/details/details-page.tsx",
	"pages/web/discovery/discovery-page.tsx",
	"pages/web/media-files/media-files-page.tsx",
	"pages/web/my/my-page.tsx",
	"pages/web/person/components/person-page-skeleton.tsx",
	"pages/web/person/person-page.tsx",
	"pages/web/playlists/playlist-by-id-page.tsx",
	"pages/web/playlists/playlists-page.tsx",
	"pages/web/search/search-page.tsx",
	"pages/web/taxonomy-page.tsx",
	"pages/web/upcoming/upcoming-page.tsx",
	"pages/web/watchlist/components/watchlist-page-skeleton.tsx",
	"pages/web/watchlist/sections/watchlist-grid.tsx",
	"pages/web/watchlist/watchlist-page.tsx",
];

describe("main landmark guard", () => {
	test("every app layout renders the skip link", () => {
		const offenders = SKIP_LINK_LAYOUTS.filter((file) => !read(join(SRC, file)).includes("<SkipLink"));
		expect(offenders).toEqual([]);
	});

	test("every page anchors its main landmark at #main-content", () => {
		const offenders = MAIN_CONTENT_FILES.filter((file) => !ANCHORED_MAIN_TAG.test(read(join(SRC, file))));
		expect(offenders).toEqual([]);
	});

	test("no literal main tag outside the reviewed standalone screens lacks the anchor", () => {
		const offenders: string[] = [];
		for (const file of tsxFiles(SRC)) {
			const relativePath = relative(SRC, file);
			if (STANDALONE_MAIN_FILES.has(relativePath) || relativePath.includes(".test.")) continue;
			// Comments mention `<main>` in prose; strip them so only JSX tags count.
			const source = readFileSync(file, "utf8").replace(BLOCK_COMMENT, "").replace(LINE_COMMENT, "");
			for (const match of source.matchAll(MAIN_TAG)) {
				if (!(match[0].includes('id="main-content"') && match[0].includes("tabIndex={-1}"))) {
					offenders.push(`${relativePath}: ${match[0].replace(WHITESPACE_RUN, " ").slice(0, 90)}`);
				}
			}
		}
		expect(offenders).toEqual([]);
	});
});
