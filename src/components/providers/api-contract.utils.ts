import { API_CONTRACT_VERSION as SDK_API_CONTRACT_VERSION } from "@reelvault/sdk/common/contract/version";

/**
 * The contract this build expects. The SDK owns the value (`1.7.0` with the
 * 1.7 contract): the server publishes the same constant as `apiContractVersion`
 * of `GET /server`, while `GET /health` reports the oldest contract it still
 * answers. Deep import on purpose — the `@reelvault/sdk/common` barrel would
 * pull every contract schema into the eager shell for one string.
 */
export const API_CONTRACT_VERSION: string = SDK_API_CONTRACT_VERSION;
