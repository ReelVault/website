import { describe, expect, it } from "bun:test";

import { API_CONTRACT_VERSION } from "@reelvault/sdk/common/contract/version";

import { API_CONTRACT_VERSION as BUNDLE_CONTRACT_VERSION } from "@/components/providers/api-contract.utils";
import { compareContractVersions } from "@/utils/contract-compatibility";

import { webVersionFileFor } from "./web-version-file";

/** The contract the server 1.7.0 speaks on `GET /server`: its current (newest) contract, the SDK constant. */
const SERVER_CONTRACT = "1.7.0";

describe("web version file", () => {
	it("declares the SDK contract next to any release version, never a contract derived from it", () => {
		expect(webVersionFileFor("1.5.1")).toEqual({ version: "1.5.1", apiContractVersion: API_CONTRACT_VERSION });
		expect(webVersionFileFor("9.9.9").apiContractVersion).toBe(API_CONTRACT_VERSION);
	});

	it("reports the same contract as the web bundle, so web 1.7.0 against server 1.7.0 is matching", () => {
		const file = webVersionFileFor("1.7.0");

		expect(BUNDLE_CONTRACT_VERSION).toBe(API_CONTRACT_VERSION);
		expect(file.apiContractVersion).toBe(API_CONTRACT_VERSION);
		expect(SERVER_CONTRACT).toBe(API_CONTRACT_VERSION);
		expect(compareContractVersions(SERVER_CONTRACT, file.apiContractVersion)).toBe("matching");
	});
});
