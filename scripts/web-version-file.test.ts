import { describe, expect, it } from "bun:test";
import { API_CONTRACT_VERSION } from "@/components/providers/api-contract.utils";
import { compareContractVersions } from "@/utils/contract-compatibility";
import packageInfo from "../package.json";
import { webVersionFileFor } from "./web-version-file";

/** The contract the server 1.6.0 speaks: its minor release line, as `version.constants.ts` derives it. */
const SERVER_CONTRACT = "1.6.0";

describe("web version file", () => {
	it("declares the contract of the release line next to the release version", () => {
		expect(webVersionFileFor("1.5.1", undefined)).toEqual({ version: "1.5.1", apiContractVersion: "1.5.0" });
	});

	it("reports the same contract as the web bundle, so web 1.6.0 against server 1.6.0 is matching", () => {
		const file = webVersionFileFor(packageInfo.version, undefined);

		expect(file.apiContractVersion).toBe(API_CONTRACT_VERSION);
		expect(compareContractVersions(SERVER_CONTRACT, file.apiContractVersion)).toBe("matching");
	});

	it("keeps a contract pinned through VITE_API_CONTRACT_VERSION", () => {
		expect(webVersionFileFor("1.5.1", "1.4.0").apiContractVersion).toBe("1.4.0");
	});
});
