/**
 * The `version.json` the website build writes next to `index.html`. The server reads `apiContractVersion` to decide
 * whether this UI speaks a newer or older contract than the server. Without the field the server falls back to the
 * release version, which names a patch-level contract (`1.5.1`) that the server never speaks.
 */
export interface WebVersionFile {
	version: string;
	apiContractVersion: string;
}

/**
 * The file for one release. The contract follows the minor release line (`1.5.1` speaks `1.5.0`), the same rule as
 * `src/components/providers/api-contract.utils.ts`, unless the build pins one through `VITE_API_CONTRACT_VERSION`.
 */
export function webVersionFileFor(releaseVersion: string, contractOverride: string | undefined): WebVersionFile {
	const [major = "0", minor = "0"] = releaseVersion.split(".");

	return { version: releaseVersion, apiContractVersion: contractOverride ?? `${major}.${minor}.0` };
}
