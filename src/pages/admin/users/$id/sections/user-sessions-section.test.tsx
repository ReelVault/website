import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The sessions list must tell loading and failure apart from an empty account:
 * while the read runs (or fails) the section must not claim nobody is signed
 * in, and signing out everywhere stays reachable after a failed read.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

type SessionsMode = "pending" | "error" | "empty" | "list";

let mode: SessionsMode = "empty";
let refetchCalls = 0;

await mock.module("@/client/hooks/use-admin-user-sessions", () => ({
	useUserSessions: () => {
		if (mode === "pending") {
			return { data: undefined, isPending: true, isError: false, error: null, refetch: () => Promise.resolve() };
		}

		if (mode === "error") {
			return {
				data: undefined,
				isPending: false,
				isError: true,
				error: new Error("offline"),
				refetch: () => {
					refetchCalls++;

					return Promise.resolve();
				},
			};
		}

		if (mode === "list") {
			return {
				data: {
					data: [
						{
							id: "session-1",
							userAgent: "Firefox on Linux",
							ipAddress: "192.0.2.10",
							createdAt: "2026-11-01T10:00:00.000Z",
							updatedAt: "2026-11-02T10:00:00.000Z",
						},
					],
				},
				isPending: false,
				isError: false,
				error: null,
				refetch: () => Promise.resolve(),
			};
		}

		return {
			data: { data: [] },
			isPending: false,
			isError: false,
			error: null,
			refetch: () => Promise.resolve(),
		};
	},
	useRevokeUserSession: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
	useRevokeUsersSessions: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
}));

const { UserSessionsSection } = await import("./user-sessions-section");

afterEach(() => {
	mode = "empty";
	refetchCalls = 0;
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const EMPTY_TEXT = "This account is not signed in anywhere.";

describe("user sessions section", () => {
	test("while the read is pending it shows loading, not an empty account", () => {
		mode = "pending";

		const view = render(<UserSessionsSection userId="user-1" />);

		expect(view.queryByText(EMPTY_TEXT)).toBeNull();
		expect(view.getByText("Loading…")).toBeTruthy();
		expect(view.queryByRole("button", { name: "Sign out everywhere" })).toBeNull();
	});

	test("a failed read shows an error with a retry and keeps sign-out-everywhere reachable", async () => {
		mode = "error";

		const view = render(<UserSessionsSection userId="user-1" />);

		expect(view.getByText("Could not fetch this account's sessions.")).toBeTruthy();
		expect(view.queryByText(EMPTY_TEXT)).toBeNull();
		expect(view.getByRole("button", { name: "Sign out everywhere" })).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(refetchCalls).toBe(1));
	});

	test("an empty account after a successful read keeps the empty text and hides the action", () => {
		mode = "empty";

		const view = render(<UserSessionsSection userId="user-1" />);

		expect(view.getByText(EMPTY_TEXT)).toBeTruthy();
		expect(view.queryByRole("button", { name: "Sign out everywhere" })).toBeNull();
	});

	test("a signed-in account lists its sessions and offers sign-out-everywhere", () => {
		mode = "list";

		const view = render(<UserSessionsSection userId="user-1" />);

		expect(view.getByText("Firefox on Linux")).toBeTruthy();
		expect(view.getByRole("button", { name: "Sign out everywhere" })).toBeTruthy();
	});
});
