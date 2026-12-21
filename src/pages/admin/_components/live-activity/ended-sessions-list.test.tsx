import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The ended-sessions list must tell a failed read from an empty history: an
 * error (or the first load) never renders the "no playback has ended" state.
 */

ensureDom();
overwriteGetLocale(() => "en");

type EndedState = "pending" | "error" | "empty";

let state: EndedState = "empty";
let refetchCalls = 0;

await mock.module("@/client/hooks/use-admin-live-activity", () => ({
	useAdminEndedLiveSessions: () => ({
		data: state === "empty" ? { data: [] } : undefined,
		isPending: state === "pending",
		isError: state === "error",
		error: state === "error" ? new Error("ended fetch failed") : null,
		refetch: () => {
			refetchCalls++;

			return Promise.resolve();
		},
	}),
}));

function MockAdminSection({ title, children }: { title?: ReactNode; children?: ReactNode }) {
	return (
		<section>
			{title !== undefined && <h2>{title}</h2>}
			{children}
		</section>
	);
}

await mock.module("@/pages/admin/admin-ui", () => ({
	AdminSection: MockAdminSection,
}));

await mock.module("@/client/client", () => ({
	reelvault: { admin: { logs: { getLiveSessionLogUrl: (sessionId: string) => `/log/${sessionId}` } } },
}));

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { EndedSessionsList } = await import("./ended-sessions-list");

beforeEach(() => {
	state = "empty";
	refetchCalls = 0;
});
afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("ended sessions list", () => {
	test("while the first read is pending it shows loading, not the empty history", () => {
		state = "pending";
		const view = render(<EndedSessionsList />);

		expect(view.getByText("Loading…")).toBeTruthy();
		expect(view.queryByText("No playback has ended since the server started.")).toBeNull();
	});

	test("a failed read shows an error with a retry, not an empty history", async () => {
		state = "error";
		const view = render(<EndedSessionsList />);

		expect(view.getByText("Could not fetch live activity")).toBeTruthy();
		expect(view.queryByText("No playback has ended since the server started.")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(refetchCalls).toBe(1));
	});

	test("a successful empty answer still reads as an empty history", () => {
		const view = render(<EndedSessionsList />);

		expect(view.getByText("No playback has ended since the server started.")).toBeTruthy();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});
});
