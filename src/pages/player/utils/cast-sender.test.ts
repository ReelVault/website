import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The sender loads its framework script once, but a failed load (transient
 * network error, timeout, a browser that cannot cast) must not be cached
 * forever: the next entry retries, and each attempt detaches its own script
 * callback when it settles.
 */

const appendedScripts: HTMLScriptElement[] = [];
let originalAppend: typeof document.head.append | undefined;

beforeAll(() => {
	ensureDom();
	// happy-dom reports a failed external script synchronously on append, which
	// would settle the load before the test can drive the framework callback.
	// Capture the script elements instead of inserting them: no network, and
	// the callback stays installed until the test settles it.
	originalAppend = document.head.append.bind(document.head);
	document.head.append = (...nodes: Array<string | Node>) => {
		for (const node of nodes) {
			if (typeof node !== "string" && node instanceof HTMLScriptElement) appendedScripts.push(node);
		}
	};
});
afterAll(() => {
	if (originalAppend) document.head.append = originalAppend;
	unregisterDom();
});

const { CAST_SENDER_SCRIPT_URL, ensureCastSender, getCastSenderSnapshot } = await import("@/pages/player/utils/cast-sender");

class FakeRemotePlayer {
	isConnected = false;
	isPaused = true;
	currentTime = 0;
}

class FakeRemotePlayerController {
	addEventListener(): void {
		return;
	}
	removeEventListener(): void {
		return;
	}
	playOrPause(): void {
		return;
	}
	seek(): void {
		return;
	}
}

function installCastFramework(): void {
	const context = {
		setOptions: () => undefined,
		addEventListener: () => undefined,
		getCastState: () => "NOT_CONNECTED",
		getCurrentSession: () => null,
		requestSession: () => Promise.resolve(undefined),
		endCurrentSession: () => undefined,
	};
	window.cast = {
		framework: {
			CastContext: { getInstance: () => context },
			CastContextEventType: { CAST_STATE_CHANGED: "cast_state_changed" },
			RemotePlayer: FakeRemotePlayer,
			RemotePlayerController: FakeRemotePlayerController,
			RemotePlayerEventType: {
				IS_CONNECTED_CHANGED: "is_connected_changed",
				IS_PAUSED_CHANGED: "is_paused_changed",
				CURRENT_TIME_CHANGED: "current_time_changed",
			},
		},
	} as unknown as typeof window.cast;
	window.chrome = {
		cast: {
			AutoJoinPolicy: { ORIGIN_SCOPED: "origin_scoped" },
			media: { DEFAULT_MEDIA_RECEIVER_APP_ID: "test-receiver" },
		},
	} as unknown as typeof window.chrome;
}

describe("ensureCastSender", () => {
	test("loads only the fixed CSP-scoped gstatic sender URL", () => {
		expect(CAST_SENDER_SCRIPT_URL).toBe("https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1");
	});

	test("retries after a failed framework load instead of caching the failure forever", async () => {
		const first = ensureCastSender();
		expect(appendedScripts.map((script) => script.src)).toEqual([CAST_SENDER_SCRIPT_URL]);

		const firstCallback = window.__onGCastApiAvailable;
		if (typeof firstCallback !== "function") throw new Error("the first load must install the framework callback");

		firstCallback(false);
		await first;

		expect(getCastSenderSnapshot().status).toBe("unavailable");
		// Settled attempts detach their callback, so a late script answer is inert.
		expect(window.__onGCastApiAvailable).toBeUndefined();

		installCastFramework();
		const second = ensureCastSender();
		expect(getCastSenderSnapshot().status).toBe("loading");
		expect(appendedScripts.map((script) => script.src)).toEqual([CAST_SENDER_SCRIPT_URL, CAST_SENDER_SCRIPT_URL]);

		const secondCallback = window.__onGCastApiAvailable;
		if (typeof secondCallback !== "function") throw new Error("the retry must install a fresh framework callback");

		expect(secondCallback).not.toBe(firstCallback);
		secondCallback(true);
		await second;

		expect(getCastSenderSnapshot().status).toBe("ready");
		expect(window.__onGCastApiAvailable).toBeUndefined();

		// A ready sender stays cached: no new load is started.
		await ensureCastSender();
		expect(getCastSenderSnapshot().status).toBe("ready");
		expect(window.__onGCastApiAvailable).toBeUndefined();
	});
});
