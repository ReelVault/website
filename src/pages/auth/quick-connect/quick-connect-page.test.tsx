import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** The quick-connect page sets the document title like every other auth page. */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter({
	useLocation: () => ({ href: "http://localhost/quick-connect" }),
	useNavigate: () => mock(() => Promise.resolve()),
	useRouter: () => ({ invalidate: () => Promise.resolve() }),
});

const authHooks = await import("@/client/hooks/use-auth");
await mock.module("@/client/hooks/use-auth", () => ({
	...authHooks,
	useQuickConnectRedeem: () => ({
		mutateAsync: mock(() => Promise.resolve()),
		isPending: false,
		error: null,
	}),
}));

const currentProfileHooks = await import("@/client/hooks/use-current-profile");
await mock.module("@/client/hooks/use-current-profile", () => ({
	...currentProfileHooks,
	useCurrentUser: () => ({ user: null, isLoading: false }),
}));

await mock.module("@/pages/auth/quick-connect/hooks/use-quick-connect-pairing", () => ({
	useQuickConnectPairing: () => ({
		pairCode: "123456",
		pairExpiresAt: Date.now() + 120_000,
		isExpired: false,
		isPending: false,
		error: null,
		startPairing: mock(),
		retry: mock(),
	}),
}));

const { cleanup, render } = await import("@testing-library/react");
const { default: QuickConnectPage } = await import("@/pages/auth/quick-connect/quick-connect-page");

afterEach(() => {
	cleanup();
	document.title = "";
});

afterAll(() => {
	document.title = "";
});

registerDomSuite();

describe("quick-connect page title", () => {
	test("sets the document title on mount", () => {
		render(<QuickConnectPage />);

		expect(document.title).toBe("Device quick connect · ReelVault");
	});
});
