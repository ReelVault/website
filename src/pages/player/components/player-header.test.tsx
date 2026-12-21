import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";

import { cloneElement, type ReactElement, type ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The session's queue position is a server fact rendered in the player header. */

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());
overwriteGetLocale(() => "en");

let queue: { position: number; total: number } | undefined;

function MockTooltip({ children }: { children?: ReactNode }) {
	return <>{children}</>;
}
function MockTooltipContent({ children }: { children?: ReactNode }) {
	return <>{children}</>;
}
function MockTooltipTrigger({
	children,
	render,
	className,
}: {
	children?: ReactNode;
	render?: ReactElement<Record<string, unknown>>;
	className?: string;
}) {
	if (render) return cloneElement(render, { ...render.props, className }, children);

	return (
		<button type="button" className={className}>
			{children}
		</button>
	);
}

await mock.module("@/components/ui/tooltip", () => ({
	Tooltip: MockTooltip,
	TooltipContent: MockTooltipContent,
	TooltipTrigger: MockTooltipTrigger,
}));

await mock.module("@tanstack/react-router", () => ({ useNavigate: () => mock() }));

await mock.module("@/pages/player/player-context", () => ({
	usePlayerCast: () => ({ isAvailable: false, phase: "idle" }),
	usePlayerActions: () => ({ syncPlaybackProgress: mock(() => Promise.resolve()) }),
	usePlayerDiagnosticsToggle: () => ({ isOpen: false, toggle: mock(), close: mock() }),
	usePlayerInfo: () => ({ mediaFileId: "file-1", metadataId: "show-1", title: "Pilot", queue }),
	usePlayerNextEpisode: () => ({ currentEpisode: null }),
}));

const { cleanup, render } = await import("@testing-library/react");
const { PlayerHeader } = await import("@/pages/player/components/player-header");

describe("player queue position", () => {
	test("renders the server position and total in the chrome", () => {
		queue = { position: 2, total: 5 };

		const { getByTestId } = render(<PlayerHeader />);
		const badge = getByTestId("player-queue-position");

		expect(badge.textContent).toBe("2 of 5");
		expect(badge.getAttribute("aria-live")).toBe("polite");
		cleanup();
	});

	test("the statistics button carries its accessible name when the label collapses", () => {
		const view = render(<PlayerHeader />);

		expect(view.getByRole("button", { name: "Show playback statistics" })).toBeTruthy();
		cleanup();
	});

	test("renders nothing when the session carries no queue", () => {
		queue = undefined;

		const { queryByTestId } = render(<PlayerHeader />);

		expect(queryByTestId("player-queue-position")).toBeNull();
		cleanup();
	});
});
