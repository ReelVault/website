import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)[^>]*>/i;
const PINNED_REACT_DOCTOR = /uses:\s+millionco\/react-doctor@[0-9a-f]{40}\s+# v2/;
const UNPINNED_REACT_DOCTOR = /uses:\s+millionco\/react-doctor@v2\b/;

describe("release build guards", () => {
	test("release builds ignore local .env files and get a generated frontend build id", () => {
		const releaseScript = read("scripts/release-web.sh");
		const viteConfig = read("vite.config.ts");

		expect(releaseScript).toContain("REELVAULT_RELEASE_BUILD=1 bun run build");
		expect(viteConfig).toContain('const RELEASE_BUILD_ENV = "REELVAULT_RELEASE_BUILD"');
		expect(viteConfig).toContain('loadEnv(mode, releaseBuild ? false : process.cwd(), "")');
		expect(viteConfig).toContain("envDir: releaseBuild ? false : undefined");
		expect(viteConfig).toContain('"import.meta.env.VITE_FRONTEND_BUILD_ID": JSON.stringify(frontendBuildId)');
	});

	test("index.html paints a boot placeholder that disappears once the app renders", () => {
		const html = read("index.html");

		expect(html).toContain('<div id="boot-splash"');
		expect(html).toContain("#root:not(:empty) + #boot-splash");
		expect(html).not.toMatch(INLINE_SCRIPT);
	});

	test("the React Doctor workflow pins the third-party action to a commit and the reviewed major", () => {
		const workflow = read(".github/workflows/react-doctor.yml");

		expect(workflow).toMatch(PINNED_REACT_DOCTOR);
		expect(workflow).not.toMatch(UNPINNED_REACT_DOCTOR);
	});
});
