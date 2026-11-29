import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { currentProfileState } from "./current-profile-state";
import { ensureDom, unregisterDom } from "./register-dom";

/** The shared profile menu carries the active profile's kids flag into both navbar variants. */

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

const viewerHooks = await import("@/client/hooks/use-viewer");
await mock.module("@/client/hooks/use-viewer", () => ({
	...viewerHooks,
	useViewer: () => ({ hasPermission: () => false }),
}));

const profileHooks = await import("@/client/hooks/use-current-profile");
await mock.module("@/client/hooks/use-current-profile", () => ({
	...profileHooks,
	useCurrentUser: () => ({ profile: currentProfileState.profile }),
}));

const { cleanup, renderHook } = await import("@testing-library/react");
const { useProfileMenu } = await import("@/components/navbar/use-profile-menu");

afterEach(() => {
	cleanup();
	currentProfileState.profile = null;
});

afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	unregisterDom();
});

describe("navbar profile menu kids flag", () => {
	test("marks the active profile as kids", () => {
		currentProfileState.profile = { kids: true };

		expect(renderHook(() => useProfileMenu()).result.current.isKids).toBe(true);
	});

	test("adult profiles stay unmarked", () => {
		currentProfileState.profile = { kids: false };

		expect(renderHook(() => useProfileMenu()).result.current.isKids).toBe(false);
	});
});
