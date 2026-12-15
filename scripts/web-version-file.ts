import { API_CONTRACT_VERSION } from "@reelvault/sdk/common/contract/version";

/**
 * The `version.json` the website build writes next to `index.html`. The server reads `apiContractVersion` to decide
 * whether this UI speaks a newer or older contract than the server. The contract is the SDK's constant — the same
 * value the bundle compares against `GET /server` — never derived from the release version, whose patch number the
 * server never speaks.
 */
export interface WebVersionFile {
	version: string;
	apiContractVersion: string;
}

/** The file for one release: the release version next to the contract this build speaks. */
export function webVersionFileFor(releaseVersion: string): WebVersionFile {
	return { version: releaseVersion, apiContractVersion: API_CONTRACT_VERSION };
}
