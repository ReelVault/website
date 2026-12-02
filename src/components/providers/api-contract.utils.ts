/** The contract this build expects; the server publishes the same value in its bootstrap/health payload. */
export const API_CONTRACT_VERSION = import.meta.env.VITE_API_CONTRACT_VERSION ?? "1.4.0";
