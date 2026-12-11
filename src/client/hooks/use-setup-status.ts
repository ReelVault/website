import { useViewer } from "./use-viewer";

/** Setup state is part of the viewer entry — never a second status request. */
export function useSetupStatus() {
	const { setup, isLoading, isError, error, refetch } = useViewer();

	return {
		data: setup,
		isLoading,
		isError,
		error,
		refetch,
	};
}

export function useIsSetupRequired() {
	const status = useSetupStatus();

	return {
		isLoading: status.isLoading,
		isError: status.isError,
		isRequired: status.data?.required ?? true,
		// Defaults to false so a default home server (token mode off) never sees
		// the token step, even during the initial fetch.
		tokenRequired: status.data?.tokenRequired ?? false,
		// Present only while setup is required and no public URL is set; empty otherwise.
		lanAddresses: status.data?.lanAddresses ?? [],
		discoveryEnabled: status.data?.discoveryEnabled ?? false,
		isReady: status.data?.required === false,
		refetch: status.refetch,
	};
}
