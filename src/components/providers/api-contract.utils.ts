import packageInfo from "../../../package.json";

const [contractMajor = "0", contractMinor = "0"] = packageInfo.version.split(".");

/** The contract this build expects; the server publishes the same value in its bootstrap/health payload. It follows the minor release line, like the server's. */
export const API_CONTRACT_VERSION: string = import.meta.env.VITE_API_CONTRACT_VERSION ?? `${contractMajor}.${contractMinor}.0`;
