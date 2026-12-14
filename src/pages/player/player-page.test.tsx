import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { ReelVaultError } from "@reelvault/sdk/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource, mockRouter } from "@/test-utils/test-harness";

/**
 * The player page gates: a failed first read of the playback view is a retryable
 * error (never endless "preparing playback"), and a failed refetch of the view
 * or the preferences keeps the mounted player on the cached data.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

await mockRouter({
	useParams: () => ({ id: "file-1" }),
	useSearch: () => ({ resume: 0 }),
});

let viewFails = false;
let viewCalls = 0;
let preferencesFailedWithData = false;
let sessionError: unknown = null;

const TERMINATED_SERVER_TEXT = /Playback session was terminated/;

const VIEW = {
	metadata: { title: "Test Film" },
	mediaFile: { id: "file-1", audioStreams: [] },
	chapters: [],
};

await mockClientResource({
	playbackSessions: {
		getView: () => {
			viewCalls++;

			return viewFails ? Promise.reject(new Error("view offline")) : Promise.resolve(VIEW);
		},
	},
});

await mock.module("@/client/hooks/use-current-profile", () => ({
	useCurrentUser: () => ({ profile: { id: "profile-1" }, isLoading: false }),
}));

await mock.module("@/client/hooks/use-profiles", () => ({
	useProfilePreferences: () => ({
		preferences: { id: "profile-1" },
		isLoading: false,
		error: preferencesFailedWithData ? new Error("prefs offline") : null,
		refetch: () => Promise.resolve(),
	}),
}));

const playbackSessionModule = await import("@/client/hooks/use-playback-session");

await mock.module("@/client/hooks/use-playback-session", () => {
	return {
		...playbackSessionModule,
		usePlaybackSession: () => ({
			data: { id: "session-1" },
			isPending: false,
			error: sessionError,
			isFetching: false,
			refetch: () => Promise.resolve(),
			reconnect: () => undefined,
		}),
	};
});

await mock.module("@/client/hooks/use-plugin-ui", () => ({
	usePlaybackPreRoll: () => ({ isEnabled: false, isPending: false, entries: [] }),
}));

await mock.module("./hooks/use-client-capabilities", () => ({
	useClientCapabilities: () => ({}),
}));

function StubAppPlayer() {
	return <div data-testid="player" />;
}

await mock.module("./app-player", () => ({
	AppPlayer: StubAppPlayer,
}));

function StubPreRollOverlay() {
	return null;
}

await mock.module("./components/cinema-pre-roll-overlay", () => ({
	CinemaPreRollOverlay: StubPreRollOverlay,
}));

const { default: PlayerByIdPage } = await import("@/pages/player/player-page");
const { playbackViewQueryOptions } = await import("@/client/hooks/use-playback-session");

function renderPlayer(client: QueryClient) {
	return render(
		<QueryClientProvider client={client}>
			<PlayerByIdPage />
		</QueryClientProvider>,
	);
}

afterEach(() => {
	viewFails = false;
	viewCalls = 0;
	preferencesFailedWithData = false;
	sessionError = null;
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("player page gates", () => {
	test("a failed first read of the view shows the playback error with a retry, not endless preparing", async () => {
		viewFails = true;
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderPlayer(client);

		await waitFor(() => expect(view.getByText("Could not start playback")).toBeTruthy());
		expect(view.queryByText("Preparing playback…")).toBeNull();
		expect(view.queryByTestId("player")).toBeNull();

		const callsBefore = viewCalls;
		viewFails = false;
		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(viewCalls).toBeGreaterThan(callsBefore));
	});

	test("an administrator-terminated session shows the translated title, never the server's English message", async () => {
		viewFails = true;
		sessionError = new ReelVaultError(
			403,
			"Forbidden",
			{ code: "stream.session_terminated", detail: "Playback session was terminated" },
			"https://example.test/v1/playback-sessions",
		);
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderPlayer(client);

		await waitFor(() => expect(view.getByText("Playback was stopped by the administrator")).toBeTruthy());
		expect(view.getByText("A server administrator stopped playback for this item.")).toBeTruthy();
		expect(view.queryByText(TERMINATED_SERVER_TEXT)).toBeNull();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});

	test("a failed refetch of the view and preferences keeps the mounted player", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderPlayer(client);

		await waitFor(() => expect(view.getByTestId("player")).toBeTruthy());

		viewFails = true;
		preferencesFailedWithData = true;
		await act(async () => {
			await client.invalidateQueries({ queryKey: playbackViewQueryOptions("file-1").queryKey });
		});
		// The preferences flag flips on the same render pass via the hook mock
		// only after a state change; force one by re-rendering under the same client.
		view.rerender(
			<QueryClientProvider client={client}>
				<PlayerByIdPage />
			</QueryClientProvider>,
		);

		expect(view.getByTestId("player")).toBeTruthy();
		expect(view.queryByText("Could not start playback")).toBeNull();
	});
});
