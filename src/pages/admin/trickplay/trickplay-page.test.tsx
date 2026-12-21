import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * Removing trickplay previews invalidates both stat reads: when the refetch
 * fails, the cached cards and artifact rows must stay, and the artifact
 * section's cold error must offer a retry (it previously had none).
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

let statsError: Error | null = null;
let artifactsError: Error | null = null;
let artifactsHasData = true;
let artifactRefetchCalls = 0;

await mock.module("@/client/hooks/use-admin-trickplay", () => ({
	useTrickplayStats: () => ({
		stats: { total: 10, withTrickplay: 7, missingTrickplay: 3, storageBytes: 100, storageBudgetBytes: 1000 },
		isLoading: false,
		isFetching: false,
		error: statsError,
		refetch: () => Promise.resolve(),
	}),
	useArtifactStats: () => ({
		artifacts: [{ pluginId: "core", kind: "sprites", count: 42 }],
		hasData: artifactsHasData,
		isLoading: false,
		error: artifactsError,
		refetch: () => {
			artifactRefetchCalls++;

			return Promise.resolve();
		},
	}),
	useGenerateAllTrickplay: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
}));

await mock.module("@/pages/admin/trickplay/trickplay-regeneration-section", () => ({
	TrickplayRegenerationSection: () => null,
}));

const { default: AdminTrickplayPage } = await import("@/pages/admin/trickplay/trickplay-page");

afterEach(() => {
	cleanup();
	statsError = null;
	artifactsError = null;
	artifactsHasData = true;
	artifactRefetchCalls = 0;
});
registerDomSuite(() => mock.restore());

describe("admin trickplay page", () => {
	test("a failed refetch with cached stats keeps the cards and artifact rows", () => {
		statsError = new Error("refetch failed");
		artifactsError = new Error("refetch failed");
		const view = render(<AdminTrickplayPage />);

		expect(view.getByText("10")).toBeTruthy();
		expect(view.getByText("core")).toBeTruthy();
		expect(view.getByText("42")).toBeTruthy();
		expect(view.queryByText("Could not load data")).toBeNull();
	});

	test("the artifact section offers a retry when its read fails without data", () => {
		artifactsError = new Error("load failed");
		artifactsHasData = false;
		const view = render(<AdminTrickplayPage />);

		expect(view.getByText("Could not load data")).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(artifactRefetchCalls).toBe(1);
	});
});
