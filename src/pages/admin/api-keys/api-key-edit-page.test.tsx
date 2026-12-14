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
 * generic; its title already names the key.
 */

ensureDom();

const { cleanup, fireEvent, render } = await import("@testing-library/react");

overwriteGetLocale(() => "en");

const noop = () => Promise.resolve();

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
			apiKeysQuery: { data: [apiKeyFixture], isPending: false, isError: false },
			updateMutation: { isPending: false, mutateAsync: noop },
			revokeMutation: { isPending: false, mutateAsync: noop },
		}),
	}));

	({ default: AdminApiKeyEditPageComponent } = await import("@/pages/admin/api-keys/api-key-edit-page"));
});

afterEach(cleanup);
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
});
