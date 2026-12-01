import { afterEach, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "./register-dom";

/** The shared profile menu hands the bootstrap policy of the active profile to both navbar variants. */

ensureDom();

overwriteGetLocale(() => "en");

const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({
	...router,
	useNavigate: () => mock(),
	useRouter: () => ({ invalidate: mock() }),
}));

const authHooks = await import("@/client/hooks/use-auth");
await mock.module("@/client/hooks/use-auth", () => ({
	...authHooks,
	useLogout: () => ({ mutateAsync: () => Promise.resolve(), isPending: false }),
}));

const viewerState: { session: { profile: { policy: { id: string | null; name: string | null; rules: Record<string, unknown> } } } | null } =
	{
		session: null,
	};
const viewerHooks = await import("@/client/hooks/use-viewer");
await mock.module("@/client/hooks/use-viewer", () => ({
	...viewerHooks,
	useViewer: () => ({ hasPermission: () => false, viewer: { session: viewerState.session } }),
}));

const profileHooks = await import("@/client/hooks/use-current-profile");
await mock.module("@/client/hooks/use-current-profile", () => ({
	...profileHooks,
	useCurrentUser: () => ({ profile: null }),
}));

const { cleanup, renderHook } = await import("@testing-library/react");
const { useProfileMenu } = await import("@/components/navbar/use-profile-menu");

afterEach(() => {
	cleanup();
	viewerState.session = null;
});

registerDomSuite(() => {
	mock.restore();
});

describe("navbar profile menu policy", () => {
	test("exposes the active profile's policy from bootstrap", () => {
		const policy = { id: "policy-kids", name: "Junior", rules: { "playback.block": true } };
		viewerState.session = { profile: { policy } };

		expect(renderHook(() => useProfileMenu()).result.current.policy).toEqual({
			id: "policy-kids",
			name: "Junior",
			rules: { "playback.block": true },
		});
	});

	test("a visitor without a session has no policy", () => {
		expect(renderHook(() => useProfileMenu()).result.current.policy).toBeNull();
	});
});
