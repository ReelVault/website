import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const WORKFLOW_FILE = /\.ya?ml$/;
const WORKFLOWS = readdirSync(join(ROOT, ".github", "workflows")).filter((name) => WORKFLOW_FILE.test(name));
const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)[^>]*>/i;
const PINNED_REACT_DOCTOR = /uses:\s+millionco\/react-doctor@[0-9a-f]{40}\s+# v2/;
const UNPINNED_REACT_DOCTOR = /uses:\s+millionco\/react-doctor@v2\b/;
const USES_LINE = /^\s*(?:-\s*)?uses:\s*(\S+)/;
const PINNED_ACTION = /^[^@\s]+@[0-9a-f]{40}$/;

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

	test("every workflow action uses a full commit SHA", () => {
		expect(WORKFLOWS.length).toBeGreaterThan(0);
		const unpinned: string[] = [];
		for (const name of WORKFLOWS) {
			for (const [index, line] of read(`.github/workflows/${name}`).split("\n").entries()) {
				const match = USES_LINE.exec(line);
				const action = match?.[1];
				if (!action || action.startsWith("./")) continue;
				if (!PINNED_ACTION.test(action)) unpinned.push(`${name}:${index + 1} ${action}`);
			}
		}

		expect(unpinned).toEqual([]);
	});

	test("Dependabot version-update PRs stay disabled", () => {
		expect(existsSync(join(ROOT, ".github", "dependabot.yml"))).toBe(false);
		expect(existsSync(join(ROOT, ".github", "dependabot.yaml"))).toBe(false);
	});

	test("Node is pinned to 24 and CI blocks high-severity dependency advisories", () => {
		expect(read(".node-version").trim()).toBe("24");
		expect(read(".github/workflows/ci.yml")).toContain("bun audit --audit-level=high");
	});

	test("the release workflow refuses a tag whose commit is not on main", () => {
		const workflow = read(".github/workflows/release.yml");

		expect(workflow).toContain("if: github.ref_type == 'tag'");
		expect(workflow).toContain('git fetch --no-tags origin "+refs/heads/main:refs/remotes/origin/main"');
		expect(workflow).toContain("git merge-base --is-ancestor HEAD origin/main");
	});

	test("CI wires secret scanning and CodeQL", () => {
		const ci = read(".github/workflows/ci.yml");
		expect(ci).toContain("GITLEAKS_VERSION: 8.30.1");
		expect(ci).toContain('"$RUNNER_TEMP/gitleaks" dir . --no-banner --redact');
		expect(read(".github/workflows/codeql.yml")).toContain("github/codeql-action/analyze@");
	});
});
