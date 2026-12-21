import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { ApiKey } from "@reelvault/sdk";
import type { ReactNode } from "react";

import type AdminApiKeyEditPageType from "@/pages/admin/api-keys/api-key-edit-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The revoke confirmation on the edit page must be a single button: the
 * `trigger=` form (like the key list) instead of a Button nested in the
 * dialog trigger, which rendered two nested buttons. The dialog stays
 * generic; its title already names the key. A failed key list is an error
 * with a retry, never the "create a key" empty state.
 */

ensureDom();

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

overwriteGetLocale(() => "en");

const noop = () => Promise.resolve();

type ApiKeysMode = "found" | "missing" | "error";

let apiKeysMode: ApiKeysMode = "found";
let refetchCalls = 0;

let AdminApiKeyEditPageComponent: typeof AdminApiKeyEditPageType;

const apiKeyFixture: ApiKey = {
	id: "key-1",
	name: "CI token",
	keyPrefix: "rv_abc",
	scope: "read_only",
	createdAt: "2026-01-01T00:00:00.000Z",
	createdByName: null,
	expiresAt: null,
	lastUsedAt: null,
};

function apiKeysForMode(): ApiKey[] | undefined {
	if (apiKeysMode === "found") return [apiKeyFixture];
	if (apiKeysMode === "missing") return [];

	return undefined;
}

function TestLink({ children }: { children?: ReactNode }) {
	return <span>{children}</span>;
}

beforeAll(async () => {
	const router = await import("@tanstack/react-router");
	await mock.module("@tanstack/react-router", () => ({
		...router,
		Link: TestLink,
		useParams: () => ({ id: "key-1" }),
		useNavigate: () => () => Promise.resolve(),
	}));

	await mock.module("@/client/hooks/use-admin-api-keys", () => ({
		useAdminApiKeys: () => ({
			apiKeysQuery: {
				data: apiKeysForMode(),
				isPending: false,
				isError: apiKeysMode === "error",
				error: apiKeysMode === "error" ? new Error("api keys fetch failed") : null,
				refetch: () => {
					refetchCalls++;

					return Promise.resolve();
				},
			},
			updateMutation: { isPending: false, mutateAsync: noop },
			revokeMutation: { isPending: false, mutateAsync: noop },
		}),
	}));

	({ default: AdminApiKeyEditPageComponent } = await import("@/pages/admin/api-keys/api-key-edit-page"));
});

afterEach(() => {
	apiKeysMode = "found";
	refetchCalls = 0;
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("admin API key edit page revoke", () => {
	test("revoke is one non-nested button and its dialog names the key", async () => {
		const view = render(<AdminApiKeyEditPageComponent />);

		const revokeButtons = view.getAllByRole("button", { name: "Revoke" });
		expect(revokeButtons).toHaveLength(1);
		expect(revokeButtons[0]?.querySelector("button")).toBeNull();

		fireEvent.click(revokeButtons[0] as HTMLElement);

		const dialog = await view.findByRole("alertdialog");
		expect(dialog.textContent).toContain('Revoke "CI token"?');
		expect(view.getByRole("heading", { name: 'Revoke "CI token"?' })).toBeTruthy();
	});

	test("a failed key list shows an error with a retry, not the create-a-key empty state", async () => {
		apiKeysMode = "error";
		const view = render(<AdminApiKeyEditPageComponent />);

		expect(view.getByText("Could not fetch API keys")).toBeTruthy();
		expect(view.queryByText("Create a key to let external tools talk to this server.")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(refetchCalls).toBe(1));
	});

	test("a successful answer without the key still reads as the empty state", () => {
		apiKeysMode = "missing";
		const view = render(<AdminApiKeyEditPageComponent />);

		expect(view.getByText("Create a key to let external tools talk to this server.")).toBeTruthy();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});
});
