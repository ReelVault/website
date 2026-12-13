import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The copy-JSON button keeps its accessible name when its label collapses on narrow screens. */

ensureDom();
overwriteGetLocale(() => "en");

await mock.module("@/pages/player/player-context", () => ({
	usePlayerActions: () => ({ videoRef: { current: null }, hlsRef: { current: null } }),
	usePlayerDiagnosticsData: () => ({
		diagnostics: undefined,
		isPending: false,
		isError: false,
		session: { mode: "direct-stream", sessionId: "session-1" },
	}),
	usePlayerDiagnosticsToggle: () => ({ isOpen: true, toggle: mock(), close: mock() }),
}));

const { cleanup, render } = await import("@testing-library/react");
const { PlayerDiagnostics } = await import("@/pages/player/components/player-diagnostics");

afterEach(cleanup);

afterAll(() => {
	unregisterDom();
});

describe("player diagnostics copy button", () => {
	test("carries its accessible name from the aria-label, not the collapsible span", () => {
		const view = render(<PlayerDiagnostics />);

		const button = view.getByRole("button", { name: "Copy JSON" });
		expect(button.getAttribute("aria-label")).toBe("Copy JSON");
	});
});
