import { describe, expect, it } from "bun:test";
import type { AdminUpdateContractCompatibility } from "@reelvault/sdk";
import {
	blocksPage,
	type ContractOrder,
	type ContractState,
	type ContractVerdict,
	compareContractVersions,
	contractStateOf,
	contractVerdictOf,
} from "../src/utils/contract-compatibility";

describe("contract version order", () => {
	const cases: Array<[string, string, ContractOrder]> = [
		["1.4.0", "1.4.0", "matching"],
		["1.5.0", "1.4.0", "server_newer"],
		["1.4.0", "1.5.0", "web_newer"],
		// Numeric parts compare as numbers, so 1.10.0 is newer than 1.9.0.
		["1.10.0", "1.9.0", "server_newer"],
		["1.9.0", "1.10.0", "web_newer"],
		["1.4.1", "1.4.0", "server_newer"],
		["1.5.0", "1.4.9", "server_newer"],
		// A release outranks its own prerelease.
		["2.0.0", "2.0.0-rc.1", "server_newer"],
		["2.0.0-rc.1", "2.0.0", "web_newer"],
		// Numeric prerelease identifiers compare as numbers, text identifiers as text, and numbers rank lower.
		["2.0.0-rc.10", "2.0.0-rc.9", "server_newer"],
		["2.0.0-beta", "2.0.0-alpha", "server_newer"],
		["2.0.0-alpha.1", "2.0.0-alpha", "server_newer"],
		["2.0.0-1", "2.0.0-alpha", "web_newer"],
		// Build metadata never changes precedence.
		["1.4.0+build.7", "1.4.0+build.1", "matching"],
		["1.4.0+build.7", "1.4.0", "matching"],
	];

	it.each(cases)("server %s against web %s is %s", (server, web, order) => {
		expect(compareContractVersions(server, web)).toBe(order);
	});

	it("returns null when either side is not a plain semantic version", () => {
		expect(compareContractVersions("v1.4.0", "1.4.0")).toBeNull();
		expect(compareContractVersions("1.4", "1.4.0")).toBeNull();
		expect(compareContractVersions("1.4.0", "")).toBeNull();
	});
});

describe("contract verdict", () => {
	it("gives the directional verdict for ordered contracts", () => {
		expect(contractVerdictOf("1.5.0", "1.4.0")).toBe("server_newer");
		expect(contractVerdictOf("1.4.0", "1.5.0")).toBe("web_newer");
		expect(contractVerdictOf("1.4.0", "1.4.0")).toBe("matching");
	});

	it("compares contracts that cannot be ordered as text, matching only when identical", () => {
		expect(contractVerdictOf("v1.4.0", "1.4.0")).toBe("mismatch");
		expect(contractVerdictOf("1.4", "1.5")).toBe("mismatch");
		expect(contractVerdictOf("1.4", "1.4")).toBe("matching");
	});
});

describe("blocksPage", () => {
	const cases: Array<[ContractVerdict, boolean]> = [
		["matching", false],
		["web_newer", false],
		["server_newer", true],
		["mismatch", true],
	];

	it.each(cases)("the %s verdict blocks the page: %p", (verdict, blocks) => {
		expect(blocksPage(verdict)).toBe(blocks);
	});
});

describe("contract state from the server", () => {
	const cases: Array<[AdminUpdateContractCompatibility | undefined, ContractState | null]> = [
		["matching", "compatible"],
		["server_newer", "web_older"],
		["web_newer", "web_newer"],
		["updating", "updating"],
		[undefined, null],
	];

	it.each(cases)("the server's %s is shown as %s", (compatibility, state) => {
		expect(contractStateOf(compatibility)).toBe(state);
	});
});
