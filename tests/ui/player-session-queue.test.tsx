import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";
import type { ClientCapabilities } from "@reelvault/sdk";
import type { CreatePlaybackSession } from "@reelvault/sdk/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { withOverrides } from "./client-mock";
import { ensureDom, unregisterDom } from "./register-dom";

/** Session creation is idempotent: a replay keeps the queue position the server first returned. */

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());

const created: Array<{ body: CreatePlaybackSession; key: string }> = [];
const createSession = mock((body: CreatePlaybackSession, options?: { idempotencyKey?: string }) => {
	created.push({ body, key: options?.idempotencyKey ?? "" });

	return Promise.resolve({
		operationId: "operation-1",
		mode: "direct-stream" as const,
		sessionId: "session-1",
		reasons: { video: { code: "direct" }, audio: { code: "direct" } },
		audioStreamIndex: null,
		subtitleLanguage: null,
		subtitlesEnabled: false,
		forcedSubtitlesOnly: false,
		subtitleId: null,
		subtitleStreamIndex: null,
		subtitleType: null,
		queue: { position: 2, total: 5 },
	});
});

const realClient = await import("@/client/client");

await mock.module("@/client/client", () => ({
	...realClient,
	reelvault: withOverrides(realClient.reelvault, {
		playbackSessions: withOverrides(realClient.reelvault.playbackSessions, { create: createSession }),
	}),
}));

const { act, renderHook, waitFor } = await import("@testing-library/react");
const { usePlaybackSession } = await import("@/client/hooks/use-playback-session");

const capabilities: ClientCapabilities = { videoCodecs: ["h264"], audioCodecs: ["aac"] };

function wrapper({ children }: { children: ReactNode }) {
	return (
		<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{children}</QueryClientProvider>
	);
}

describe("session queue position", () => {
	test("keeps the queue from the idempotent create response on replay", async () => {
		const { result, unmount } = renderHook(() => usePlaybackSession("file-1", capabilities), { wrapper });

		await waitFor(() => expect(result.current.data?.queue).toEqual({ position: 2, total: 5 }));
		await act(() => result.current.refetch());

		expect(created).toHaveLength(2);
		expect(created[1]?.key).toBe(created[0]?.key);
		expect(result.current.data?.queue).toEqual({ position: 2, total: 5 });
		unmount();
	});
});
