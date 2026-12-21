import { useQuery } from "@tanstack/react-query";

import { readSetupLanEndpoints } from "../local-api";
import { setupQueryOptions } from "./use-viewer";

/** Setup state is its own cache entry — never a second status request. */
export function useSetupStatus() {
	const query = useQuery(setupQueryOptions());

	return {
		data: query.data ?? null,
		hasData: query.data !== undefined,
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		isError: query.isError,
		error: query.error instanceof Error ? query.error : null,
		refetch: query.refetch,
	};
}

export function useIsSetupRequired() {
	const status = useSetupStatus();
	const lanEndpoints = readSetupLanEndpoints(status.data);
	const legacyAddresses = status.data?.lanAddresses ?? [];

	return {
		isLoading: status.isLoading,
		isError: status.isError,
		hasData: status.hasData,
		isRequired: status.data?.required ?? true,
		// Defaults to false so a default home server (token mode off) never sees
		// the token step, even during the initial fetch.
		tokenRequired: status.data?.tokenRequired ?? false,
		// Present only while setup is required and no public URL is set; empty otherwise.
		lanEndpoints,
		lanAddresses: lanEndpoints.length > 0 ? lanEndpoints.map((endpoint) => endpoint.url) : legacyAddresses,
		discoveryEnabled: status.data?.discoveryEnabled ?? false,
		isReady: status.data?.required === false,
		refetch: status.refetch,
	};
}
