import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { checkWebAlignment, contractForRelease } from "./check-release-alignment";

const SCRIPT = resolve(import.meta.dir, "check-release-alignment.ts");

/** The contract module as the website ships it: the contract follows the package version's minor line. */
const DERIVED_CONTRACT = `import packageInfo from "../../../package.json";

const [contractMajor = "0", contractMinor = "0"] = packageInfo.version.split(".");

/** The contract this build expects; the server publishes the same value in its bootstrap/health payload. It follows the minor release line, like the server's. */
export const API_CONTRACT_VERSION: string = import.meta.env.VITE_API_CONTRACT_VERSION ?? \`\${contractMajor}.\${contractMinor}.0\`;
`;

const OVERRIDE = "VITE_API_CONTRACT_VERSION";
const roots: string[] = [];
const savedOverride = process.env[OVERRIDE];

beforeEach(() => {
	Reflect.deleteProperty(process.env, OVERRIDE);
});

afterEach(() => {
	if (savedOverride === undefined) Reflect.deleteProperty(process.env, OVERRIDE);
	else process.env[OVERRIDE] = savedOverride;
	for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** Runs the gate script as a child process, with the build override removed from its environment. */
async function run(args: string[]): Promise<{ exitCode: number; stderr: string }> {
	const env: Record<string, string | undefined> = { ...process.env };
	Reflect.deleteProperty(env, OVERRIDE);
	const child = Bun.spawn(["bun", SCRIPT, ...args], { stdout: "pipe", stderr: "pipe", env });
	const [stderr, exitCode] = await Promise.all([new Response(child.stderr).text(), child.exited]);
	return { exitCode, stderr };
}

function manifest(version: string, sdk: string): string {
	return JSON.stringify({ name: "fixture-web", version, dependencies: { "@reelvault/sdk": sdk } }, null, 2);
}

/** Writes a fixture checkout and returns its root. Every test gets its own directory, so module caches never mix. */
async function fixture(files: { version: string; sdk: string; contract?: string; distVersion?: string }): Promise<string> {
	const root = mkdtempSync(join(tmpdir(), "release-alignment-web-"));
	roots.push(root);
	const write = async (path: string, content: string) => {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		await Bun.write(join(root, path), content);
	};
	await write("package.json", manifest(files.version, files.sdk));
	await write("src/components/providers/api-contract.utils.ts", files.contract ?? DERIVED_CONTRACT);
	if (files.distVersion !== undefined) await write("dist/version.json", files.distVersion);
	return root;
}

describe("contractForRelease", () => {
	test("maps a web release to the contract of its minor line", () => {
		expect(contractForRelease("1.5.1")).toBe("1.5.0");
		expect(contractForRelease("0.2.3")).toBe("0.2.0");
	});

	test("rejects values that are not release versions", () => {
		expect(contractForRelease("1.5")).toBeNull();
	});
});

describe("checkWebAlignment", () => {
	test("passes when package.json, the runtime contract, the build value and the SDK pin all agree", async () => {
		const root = await fixture({ version: "1.5.1", sdk: "^1.5.0" });

		expect(await checkWebAlignment(root, "1.5.1")).toEqual([]);
	});

	test("passes when the SDK pin is a patch ahead on the release line", async () => {
		const root = await fixture({ version: "1.6.0", sdk: "^1.6.1" });

		expect(await checkWebAlignment(root, "1.6.0")).toEqual([]);
	});

	test("fails when the runtime contract is pinned to a value off the release line", async () => {
		const root = await fixture({
			version: "1.5.1",
			sdk: "^1.5.0",
			contract: `export const API_CONTRACT_VERSION: string = "1.4.0";\n`,
		});

		const problems = await checkWebAlignment(root, "1.5.1");

		expect(problems).toEqual([{ check: "api contract", message: "API_CONTRACT_VERSION is 1.4.0, release 1.5.1 needs 1.5.0" }]);
	});

	test("fails when a VITE_API_CONTRACT_VERSION override in the environment disagrees with the release", async () => {
		const root = await fixture({ version: "1.5.1", sdk: "^1.5.0" });
		process.env.VITE_API_CONTRACT_VERSION = "1.4.0";

		const checks = (await checkWebAlignment(root, "1.5.1")).map((problem) => problem.check);

		expect(checks).toEqual(["api contract", "build contract"]);
	});

	test("fails when dist/version.json was written with a stale contract", async () => {
		const root = await fixture({
			version: "1.5.1",
			sdk: "^1.5.0",
			distVersion: JSON.stringify({ version: "1.5.1", apiContractVersion: "1.5.1" }),
		});

		const problems = await checkWebAlignment(root, "1.5.1");

		expect(problems).toEqual([
			{ check: "dist contract", message: "dist/version.json has apiContractVersion 1.5.1, release 1.5.1 needs 1.5.0" },
		]);
	});

	test("passes when dist/version.json matches the release and its contract", async () => {
		const root = await fixture({
			version: "1.5.1",
			sdk: "^1.5.0",
			distVersion: JSON.stringify({ version: "1.5.1", apiContractVersion: "1.5.0" }),
		});

		expect(await checkWebAlignment(root, "1.5.1")).toEqual([]);
	});

	test("fails when package.json names a different version than the release", async () => {
		const root = await fixture({ version: "1.5.2", sdk: "^1.5.0" });

		expect((await checkWebAlignment(root, "1.5.1")).map((problem) => problem.check)).toEqual(["package version"]);
	});

	test("fails when the SDK is pinned to another line or to an exact version", async () => {
		const otherLine = await fixture({ version: "1.5.1", sdk: "^1.4.0" });
		const exact = await fixture({ version: "1.5.1", sdk: "1.5.0" });

		expect((await checkWebAlignment(otherLine, "1.5.1")).map((problem) => problem.check)).toEqual(["sdk pin"]);
		expect((await checkWebAlignment(exact, "1.5.1")).map((problem) => problem.check)).toEqual(["sdk pin"]);
	});
});

describe("bun scripts/check-release-alignment.ts", () => {
	test("exits 0 on a matching checkout", async () => {
		const root = await fixture({ version: "1.5.1", sdk: "^1.5.0" });

		expect((await run(["1.5.1", "--root", root])).exitCode).toBe(0);
	});

	test("exits 1 and names the drift on a mismatched checkout", async () => {
		const root = await fixture({
			version: "1.5.1",
			sdk: "^1.5.0",
			contract: `export const API_CONTRACT_VERSION: string = "1.4.0";\n`,
		});

		const result = await run(["v1.5.1", "--root", root]);

		expect(result.exitCode).toBe(1);
		expect(result.stderr).toContain("[api contract]");
	});

	test("never rewrites package.json, even on drift", async () => {
		const root = await fixture({ version: "1.5.2", sdk: "^1.4.0" });
		const before = await Bun.file(join(root, "package.json")).text();

		await run(["1.5.1", "--root", root]);

		expect(await Bun.file(join(root, "package.json")).text()).toBe(before);
	});
});
