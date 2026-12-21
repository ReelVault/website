import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { API_CONTRACT_VERSION } from "@reelvault/sdk/common/contract/version";

import { checkWebAlignment, contractForRelease } from "./check-release-alignment";

const SCRIPT = resolve(import.meta.dir, "check-release-alignment.ts");

/**
 * The aligned release line is the SDK constant's line: the runtime contract and
 * the build value both come from that constant now, so a fixture release only
 * aligns when it sits on the same minor line.
 */
const [sdkMajor = "0", sdkMinor = "0"] = API_CONTRACT_VERSION.split(".");
const CONTRACT = API_CONTRACT_VERSION;
const RELEASE = `${sdkMajor}.${sdkMinor}.1`;
const SDK_PIN = `^${sdkMajor}.${sdkMinor}.0`;
const SDK_PIN_PATCH_AHEAD = `^${sdkMajor}.${sdkMinor}.1`;
const PREVIOUS_CONTRACT = Number(sdkMinor) > 0 ? `${sdkMajor}.${Number(sdkMinor) - 1}.0` : `${Number(sdkMajor) - 1}.0.0`;
const PATCH_CONTRACT = `${sdkMajor}.${sdkMinor}.1`;

/**
 * The contract module as the gate loads it from a fixture checkout. The real
 * module re-exports the SDK constant; the gate only reads the exported value,
 * so the fixture stands in for it by deriving its own package line.
 */
const STAND_IN_CONTRACT = `import packageInfo from "../../../package.json";

const [contractMajor = "0", contractMinor = "0"] = packageInfo.version.split(".");

/** Stand-in for the SDK re-export in src/components/providers/api-contract.utils.ts. */
export const API_CONTRACT_VERSION: string = \`\${contractMajor}.\${contractMinor}.0\`;
`;

const roots: string[] = [];

afterEach(() => {
	for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** Runs the gate script as a child process. */
async function run(args: string[]): Promise<{ exitCode: number; stderr: string }> {
	const child = Bun.spawn(["bun", SCRIPT, ...args], { stdout: "pipe", stderr: "pipe" });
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
	await write("src/components/providers/api-contract.utils.ts", files.contract ?? STAND_IN_CONTRACT);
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
		const root = await fixture({ version: RELEASE, sdk: SDK_PIN });

		expect(await checkWebAlignment(root, RELEASE)).toEqual([]);
	});

	test("passes when the SDK pin is a patch ahead on the release line", async () => {
		const root = await fixture({ version: CONTRACT, sdk: SDK_PIN_PATCH_AHEAD });

		expect(await checkWebAlignment(root, CONTRACT)).toEqual([]);
	});

	test("fails when the runtime contract is pinned to a value off the release line", async () => {
		const root = await fixture({
			version: RELEASE,
			sdk: SDK_PIN,
			contract: `export const API_CONTRACT_VERSION: string = "${PREVIOUS_CONTRACT}";\n`,
		});

		const problems = await checkWebAlignment(root, RELEASE);

		expect(problems).toEqual([
			{ check: "api contract", message: `API_CONTRACT_VERSION is ${PREVIOUS_CONTRACT}, release ${RELEASE} needs ${CONTRACT}` },
		]);
	});

	test("fails when the build value — the SDK constant — is on another line than the release", async () => {
		const root = await fixture({ version: "1.5.1", sdk: "^1.5.0" });

		const problems = await checkWebAlignment(root, "1.5.1");

		expect(problems).toEqual([
			{ check: "build contract", message: `the build writes apiContractVersion ${CONTRACT}, release 1.5.1 needs 1.5.0` },
		]);
	});

	test("fails when dist/version.json was written with a stale contract", async () => {
		const root = await fixture({
			version: RELEASE,
			sdk: SDK_PIN,
			distVersion: JSON.stringify({ version: RELEASE, apiContractVersion: PATCH_CONTRACT }),
		});

		const problems = await checkWebAlignment(root, RELEASE);

		expect(problems).toEqual([
			{
				check: "dist contract",
				message: `dist/version.json has apiContractVersion ${PATCH_CONTRACT}, release ${RELEASE} needs ${CONTRACT}`,
			},
		]);
	});

	test("passes when dist/version.json matches the release and its contract", async () => {
		const root = await fixture({
			version: RELEASE,
			sdk: SDK_PIN,
			distVersion: JSON.stringify({ version: RELEASE, apiContractVersion: CONTRACT }),
		});

		expect(await checkWebAlignment(root, RELEASE)).toEqual([]);
	});

	test("fails when package.json names a different version than the release", async () => {
		const root = await fixture({ version: `${sdkMajor}.${sdkMinor}.2`, sdk: SDK_PIN });

		expect((await checkWebAlignment(root, RELEASE)).map((problem) => problem.check)).toEqual(["package version"]);
	});

	test("fails when the SDK is pinned to another line or to an exact version", async () => {
		const otherLine = await fixture({ version: RELEASE, sdk: `^${PREVIOUS_CONTRACT}` });
		const exact = await fixture({ version: RELEASE, sdk: CONTRACT });

		expect((await checkWebAlignment(otherLine, RELEASE)).map((problem) => problem.check)).toEqual(["sdk pin"]);
		expect((await checkWebAlignment(exact, RELEASE)).map((problem) => problem.check)).toEqual(["sdk pin"]);
	});
});

describe("bun scripts/check-release-alignment.ts", () => {
	test("exits 0 on a matching checkout", async () => {
		const root = await fixture({ version: RELEASE, sdk: SDK_PIN });

		expect((await run([RELEASE, "--root", root])).exitCode).toBe(0);
	});

	test("exits 1 and names the drift on a mismatched checkout", async () => {
		const root = await fixture({
			version: RELEASE,
			sdk: SDK_PIN,
			contract: `export const API_CONTRACT_VERSION: string = "${PREVIOUS_CONTRACT}";\n`,
		});

		const result = await run([`v${RELEASE}`, "--root", root]);

		expect(result.exitCode).toBe(1);
		expect(result.stderr).toContain("[api contract]");
	});

	test("never rewrites package.json, even on drift", async () => {
		const root = await fixture({ version: `${sdkMajor}.${sdkMinor}.2`, sdk: `^${PREVIOUS_CONTRACT}` });
		const before = await Bun.file(join(root, "package.json")).text();

		await run([RELEASE, "--root", root]);

		expect(await Bun.file(join(root, "package.json")).text()).toBe(before);
	});
});
