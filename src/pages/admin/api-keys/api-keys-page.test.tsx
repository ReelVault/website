import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { ApiKey } from "@reelvault/sdk";

import type AdminApiKeysPageType from "@/pages/admin/api-keys/api-keys-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * Every key card repeats the same three actions; each trigger names the key it
 * actuates instead of one shared name on every card. The dialogs stay generic
 * (their titles already name the key). Mocks are installed in `beforeAll` so
 * other UI test files' module stubs cannot leak into the page under test.
 */

ensureDom();

const { cleanup, render } = await import("@testing-library/react");

overwriteGetLocale(() => "en");

const noop = () => Promise.resolve();

let AdminApiKeysPageComponent: typeof AdminApiKeysPageType;

function apiKey(id: string, name: string): ApiKey {
	return {
		id,
		name,
		keyPrefix: "rv_abc",
		scope: "read_only",
		createdAt: "2026-01-01T00:00:00.000Z",
		createdByName: null,
		expiresAt: null,
		lastUsedAt: null,
	};
}

const apiKeysFixture: ApiKey[] = [apiKey("key-1", "CI token"), apiKey("key-2", "Backup script")];

beforeAll(async () => {
	await mockRouter();

	await mock.module("@/client/hooks/use-admin-api-keys", () => ({
		useAdminApiKeys: () => ({
			apiKeysQuery: { data: apiKeysFixture, isPending: false, isError: false },
			updateMutation: { isPending: false },
			rotateMutation: { isPending: false, mutateAsync: noop },
			revokeMutation: { isPending: false, mutateAsync: noop },
		}),
	}));

	({ default: AdminApiKeysPageComponent } = await import("@/pages/admin/api-keys/api-keys-page"));

	// The rotate/revoke triggers are lazily loaded confirmations; warm them
	// here so the first render is sync.
	const { ConfirmAction } = await import("@/components/confirm-action");
	const warmUp = render(
		<ConfirmAction trigger={<button type="button">Warm up</button>} title="Warm up" description="Warm up" onConfirm={() => undefined} />,
	);
	await warmUp.findByRole("button", { name: "Warm up" });
	warmUp.unmount();
});

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("admin API key card actions", () => {
	test("edit, replace-secret and revoke are named after their key on every card", () => {
		const view = render(<AdminApiKeysPageComponent />);

		for (const name of ["CI token", "Backup script"]) {
			expect(view.getByRole("link", { name: `Edit API key ${name}` })).toBeTruthy();
			expect(view.getByRole("button", { name: `Replace secret of API key ${name}` })).toBeTruthy();
			expect(view.getByRole("button", { name: `Revoke API key ${name}` })).toBeTruthy();
		}
		expect(view.queryByRole("link", { name: "Edit" })).toBeNull();
		expect(view.queryByRole("button", { name: "Replace secret" })).toBeNull();
		expect(view.queryByRole("button", { name: "Revoke" })).toBeNull();
	});
});
