import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { ReactNode } from "react";
import { ensureDom, unregisterDom } from "./register-dom";

/** The Wrapped slides keep arrow/Space navigation without stealing Space from focused controls. */

beforeAll(() => ensureDom());

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { overwriteGetLocale } = await import("@/paraglide/runtime");
overwriteGetLocale(() => "en");

await mock.module("@/client/hooks/use-insights", () => ({
	useWrappedInsights: () => ({
		data: undefined,
		isLoading: false,
		isError: false,
		error: null,
		refetch: mock(),
	}),
}));

// The Base UI portal needs a real layout engine; stub the dialog shell so the
// slide content and its keyboard handling render in place.
function StubContent({ children }: { children: ReactNode }) {
	return <div>{children}</div>;
}
function StubDescription({ children }: { children: ReactNode }) {
	return <p>{children}</p>;
}
function StubHeader({ children }: { children: ReactNode }) {
	return <div>{children}</div>;
}
function StubTitle({ children }: { children: ReactNode }) {
	return <h2>{children}</h2>;
}

await mock.module("@/components/fullscreen-dialog", () => ({
	FullscreenDialogContent: StubContent,
	FullscreenDialogDescription: StubDescription,
	FullscreenDialogHeader: StubHeader,
	FullscreenDialogTitle: StubTitle,
}));

const { InsightsWrappedContent } = await import("@/pages/user/insights/components/insights-wrapped-content");

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const PAGE_INDICATOR = /^\d+ \/ 5$/;

function renderWrapped() {
	return render(<InsightsWrappedContent year={2026} />);
}

function pageIndicator(view: ReturnType<typeof render>) {
	return view.getByText(PAGE_INDICATOR).textContent;
}

describe("Wrapped keyboard navigation", () => {
	test("ArrowRight and Space still advance the slides", () => {
		const view = renderWrapped();
		expect(pageIndicator(view)).toBe("1 / 5");

		fireEvent.keyDown(window, { key: "ArrowRight" });
		expect(pageIndicator(view)).toBe("2 / 5");

		fireEvent.keyDown(window, { key: " " });
		expect(pageIndicator(view)).toBe("3 / 5");
	});

	test("Space on a focused button leaves slide navigation to the button", () => {
		const view = renderWrapped();
		const next = view.getByRole("button", { name: "Next" });

		fireEvent.keyDown(next, { key: " " });
		expect(pageIndicator(view)).toBe("1 / 5");
	});
});
