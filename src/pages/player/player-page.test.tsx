import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { ReelVaultError } from "@reelvault/sdk/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource, mockRouter } from "@/test-utils/test-harness";

/**
 * The player page gates: only the start-blocking wave (media file → title +
 * progress) runs here; background sections wait for the controller. A failed
 * first read is a retryable error (never endless "preparing playback"), and a
 * failed refetch keeps the mounted player on the cached data.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

let searchResume: number | undefined;

await mockRouter({
	useParams: () => ({ id: "file-1" }),
	useSearch: () => ({ resume: searchResume }),
});

const TERMINATED_SERVER_TEXT = /Playback session was terminated/;

const MEDIA = {
	id: "file-1",
	metadataId: "meta-1",
	episodeId: null,
	duration: 120,
	audioStreams: [],
	videoStreams: [],
};
const METADATA = { title: "Test Film", releaseDate: "2020-01-01" };
const PROGRESS = {
	status: "in_progress",
	progress: null,
	completedEpisodes: 0,
	totalEpisodes: 0,
	episodes: {},
	fileProgress: {
		"file-1": {
			status: "in_progress",
			progress: { mediaFileId: "file-1", position: 30, duration: 120, completed: false, updatedAt: "2026-01-01T00:00:00.000Z" },
			resumePositionSeconds: 45,
		},
	},
};

let mediaImpl: (id: string, query: unknown) => Promise<unknown>;
let metadataImpl: (id: string, query: unknown) => Promise<unknown>;
let progressImpl: (query: unknown) => Promise<unknown>;
let mediaCalls = 0;
let metadataCalls = 0;
let progressCalls = 0;
let mediaQueries: unknown[] = [];
let metadataQueries: unknown[] = [];
let progressQueries: unknown[] = [];
let backgroundCalls: string[] = [];
let preferencesFailedWithData = false;
let sessionError: unknown = null;
let sessionEnabled = false;

await mockClientResource({
	media: {
		get: (id: string, query: unknown) => {
			mediaCalls++;
			mediaQueries.push(query);

			return mediaImpl(id, query);
		},
		listMarkersForMediaFile: () => {
			backgroundCalls.push("markers");

			return Promise.resolve([]);
		},
		listChapters: () => {
			backgroundCalls.push("chapters");

			return Promise.resolve([]);
		},
	},
	metadata: {
		get: (id: string, query: unknown) => {
			metadataCalls++;
			metadataQueries.push(query);

			return metadataImpl(id, query);
		},
	},
	me: {
		getPlaybackProgress: (query: unknown) => {
			progressCalls++;
			progressQueries.push(query);

			return progressImpl(query);
		},
		getMediaFilePreferences: () => {
			backgroundCalls.push("preferences");

			return Promise.resolve({ mediaFileId: "file-1", subtitleDelayMs: 0, audioLanguage: null, subtitleLanguage: null });
		},
	},
	episodes: {
		get: () => {
			backgroundCalls.push("episode");

			return Promise.resolve({});
		},
		getNeighbors: () => {
			backgroundCalls.push("neighbors");

			return Promise.resolve({ metadataId: "meta-1", episodeId: "episode-1", previous: null, next: null });
		},
	},
	subtitles: {
		list: () => {
			backgroundCalls.push("subtitles");

			return Promise.resolve({ data: [], page: 1, limit: 100, total: 0, totalPages: 0, hasMore: false });
		},
	},
});

await mock.module("@/client/hooks/use-current-profile", () => ({
	useCurrentUser: () => ({ profile: { id: "profile-1" }, isLoading: false }),
}));

await mock.module("@/client/hooks/use-profile-preferences", () => ({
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
		usePlaybackSession: (
			_id: string,
			_capabilities: unknown,
			_maxBitrate?: number,
			_audioStreamIndex?: number,
			options?: { enabled?: boolean },
		) => {
			sessionEnabled = options?.enabled ?? true;

			return {
				data: sessionError === null ? { id: "session-1" } : undefined,
				isPending: false,
				error: sessionError,
				isFetching: false,
				refetch: () => Promise.resolve(),
				reconnect: () => undefined,
			};
		},
	};
});

let preRollState: { isEnabled: boolean; isPending: boolean; entries: unknown[]; isLoadingManifest: boolean } = {
	isEnabled: false,
	isPending: false,
	entries: [],
	isLoadingManifest: false,
};
await mock.module("@/client/hooks/use-plugin-ui", () => ({
	usePlaybackPreRoll: () => preRollState,
}));

await mock.module("./hooks/use-client-capabilities", () => ({
	useClientCapabilities: () => ({}),
}));

function StubAppPlayer(props: { title?: string; resumePositionSeconds?: number }) {
	return (
		<div
			data-testid="player"
			data-title={props.title}
			data-resume-position={props.resumePositionSeconds === undefined ? undefined : String(props.resumePositionSeconds)}
		/>
	);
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
const { playerMediaFileQueryOptions } = await import("@/client/hooks/use-player-queries");
const { playbackMediaFileFields, playbackMetadataFields } = await import("@/client/utils/fields");

function renderPlayer(client: QueryClient) {
	return render(
		<QueryClientProvider client={client}>
			<PlayerByIdPage />
		</QueryClientProvider>,
	);
}

function resetState() {
	mediaImpl = () => Promise.resolve(MEDIA);
	metadataImpl = () => Promise.resolve(METADATA);
	progressImpl = () => Promise.resolve(PROGRESS);
	mediaCalls = 0;
	metadataCalls = 0;
	progressCalls = 0;
	mediaQueries = [];
	metadataQueries = [];
	progressQueries = [];
	backgroundCalls = [];
	preferencesFailedWithData = false;
	sessionError = null;
	sessionEnabled = false;
	searchResume = undefined;
	preRollState = { isEnabled: false, isPending: false, entries: [], isLoadingManifest: false };
}

resetState();

afterEach(() => {
	resetState();
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("player page gates", () => {
	test("a failed first read of the media file shows the playback error with a retry, not endless preparing", async () => {
		mediaImpl = () => Promise.reject(new Error("media offline"));
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderPlayer(client);

		await waitFor(() => expect(view.getByText("Could not start playback")).toBeTruthy());
		expect(view.queryByText("Preparing playback…")).toBeNull();
		expect(view.queryByTestId("player")).toBeNull();

		const callsBefore = mediaCalls;
		mediaImpl = () => Promise.resolve(MEDIA);
		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(mediaCalls).toBeGreaterThan(callsBefore));
		await waitFor(() => expect(view.getByTestId("player")).toBeTruthy());
	});

	test("a failed media read shows its own translated error instead of the unrelated session error", async () => {
		mediaImpl = () =>
			Promise.reject(
				new ReelVaultError(
					404,
					"Not Found",
					{ code: "media.file_missing", detail: "The file does not exist on disk." },
					"/v1/media-files/file-1",
				),
			);
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderPlayer(client);

		await waitFor(() => expect(view.getByText("Could not start playback")).toBeTruthy());
		await waitFor(() => expect(view.getByText("The file does not exist on disk.")).toBeTruthy());
		expect(view.queryByText("Check the server connection and try again.")).toBeNull();
	});

	test("a failed title read surfaces the retryable error instead of endless preparing", async () => {
		metadataImpl = () => Promise.reject(new Error("metadata offline"));
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderPlayer(client);

		await waitFor(() => expect(view.getByText("Could not start playback")).toBeTruthy());
		expect(view.queryByText("Preparing playback…")).toBeNull();

		const callsBefore = metadataCalls;
		metadataImpl = () => Promise.resolve(METADATA);
		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(metadataCalls).toBeGreaterThan(callsBefore));
		await waitFor(() => expect(view.getByTestId("player")).toBeTruthy());
	});

	test("an administrator-terminated session shows the translated title, never the server's English message", async () => {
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

	test("starts only the start-blocking wave and mounts the player once media, title and progress are ready", async () => {
		const mediaDeferred = Promise.withResolvers<unknown>();
		const progressDeferred = Promise.withResolvers<unknown>();
		mediaImpl = () => mediaDeferred.promise;
		progressImpl = () => progressDeferred.promise;
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderPlayer(client);

		await waitFor(() => expect(view.getByText("Preparing playback…")).toBeTruthy());
		expect(mediaCalls).toBe(1);
		expect(mediaQueries).toEqual([{ fields: playbackMediaFileFields, include: ["streams"] }]);
		expect(metadataCalls).toBe(0);
		expect(progressCalls).toBe(0);
		expect(sessionEnabled).toBe(false);
		expect(view.queryByTestId("player")).toBeNull();

		await act(async () => {
			mediaDeferred.resolve(MEDIA);
			await Promise.resolve();
		});

		await waitFor(() => expect(metadataCalls).toBe(1));
		await waitFor(() => expect(progressCalls).toBe(1));
		expect(progressQueries).toEqual([{ metadataId: "meta-1", include: ["fileProgress"] }]);
		expect(metadataQueries).toEqual([{ fields: playbackMetadataFields }]);
		expect(sessionEnabled).toBe(false);
		expect(view.queryByTestId("player")).toBeNull();
		expect(backgroundCalls).toEqual([]);

		await act(async () => {
			progressDeferred.resolve(PROGRESS);
			await Promise.resolve();
		});

		await waitFor(() => expect(view.getByTestId("player")).toBeTruthy());
		expect(sessionEnabled).toBe(true);
		expect(view.getByTestId("player").getAttribute("data-title")).toBe("Test Film");
		expect(view.getByTestId("player").getAttribute("data-resume-position")).toBe("45");
		expect(backgroundCalls).toEqual([]);
	});

	test("a server null resume starts the player from the beginning", async () => {
		progressImpl = () =>
			Promise.resolve({
				...PROGRESS,
				fileProgress: {
					"file-1": { ...PROGRESS.fileProgress["file-1"], resumePositionSeconds: null },
				},
			});
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderPlayer(client);

		await waitFor(() => expect(view.getByTestId("player")).toBeTruthy());
		expect(view.getByTestId("player").getAttribute("data-resume-position")).toBeNull();
	});

	test("an explicit episode resume in the URL wins over the per-file server resume without reading progress", async () => {
		searchResume = 99;
		progressImpl = () => Promise.reject(new Error("progress should not be read with a URL resume"));
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderPlayer(client);

		await waitFor(() => expect(view.getByTestId("player")).toBeTruthy());
		expect(view.getByTestId("player").getAttribute("data-resume-position")).toBe("99");
		expect(progressCalls).toBe(0);
	});

	test("URL resumes that are not finite positive numbers fall back to the fetched server resume", async () => {
		for (const invalidResume of [0, -5, Number.NaN]) {
			searchResume = invalidResume;
			progressCalls = 0;
			const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
			const view = renderPlayer(client);

			await waitFor(() => expect(view.getByTestId("player")).toBeTruthy());
			expect(progressCalls).toBe(1);
			expect(view.getByTestId("player").getAttribute("data-resume-position")).toBe("45");
			view.unmount();
		}
	});

	test("waits for the pre-roll manifest before creating the playback session", async () => {
		preRollState = { isEnabled: false, isPending: false, entries: [], isLoadingManifest: true };
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderPlayer(client);

		await waitFor(() => expect(view.getByTestId("player")).toBeTruthy());
		expect(sessionEnabled).toBe(false);

		preRollState = { isEnabled: false, isPending: false, entries: [], isLoadingManifest: false };
		view.rerender(
			<QueryClientProvider client={client}>
				<PlayerByIdPage />
			</QueryClientProvider>,
		);
		await waitFor(() => expect(sessionEnabled).toBe(true));
	});

	test("a failed refetch of the media file and preferences keeps the mounted player", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderPlayer(client);

		await waitFor(() => expect(view.getByTestId("player")).toBeTruthy());
		const callsBefore = mediaCalls;

		mediaImpl = () => Promise.reject(new Error("media offline"));
		preferencesFailedWithData = true;
		await act(async () => {
			await client.invalidateQueries({ queryKey: playerMediaFileQueryOptions("file-1").queryKey });
		});
		expect(mediaCalls).toBeGreaterThan(callsBefore);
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
