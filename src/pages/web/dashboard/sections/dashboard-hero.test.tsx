import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * A failed hero refetch with cached slides keeps them on screen under the
 * compact refresh-failed note with a retry, like the other dashboard sections.
 */

ensureDom();
overwriteGetLocale(() => "en");

interface HeroQueryState {
	data: Array<{ id: string; title: string; overview: string; type: string; releaseDate: string }> | undefined;
	isPending: boolean;
	isError: boolean;
	error: Error | null;
	refetch: () => Promise<unknown>;
}

let heroQuery: HeroQueryState;

await mock.module("@/client/hooks/use-discovery", () => ({
	useDiscoveryHero: () => heroQuery,
}));
await mock.module("../hooks/use-hero-playback-prefetch", () => ({
	useHeroPlaybackPrefetch: mock(),
}));
await mock.module("@/hooks/use-media-query", () => ({
	useMediaQuery: () => false,
}));
function StubDashboardHeroInfo({ metadata }: { metadata: { title: string } }) {
	return <div data-testid="hero-info">{metadata.title}</div>;
}

function StubDashboardHeroBackdrop() {
	return null;
}

function StubDashboardHeroEmpty() {
	return <div data-testid="hero-empty" />;
}

await mock.module("./dashboard-hero-info", () => ({
	DashboardHeroInfo: StubDashboardHeroInfo,
}));
await mock.module("./dashboard-hero-backdrop", () => ({
	DashboardHeroBackdrop: StubDashboardHeroBackdrop,
}));
await mock.module("./dashboard-hero-empty", () => ({
	DashboardHeroEmpty: StubDashboardHeroEmpty,
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { default: DashboardHero } = await import("@/pages/web/dashboard/sections/dashboard-hero");

const ITEM = {
	id: "meta-1",
	title: "First slide",
	overview: "",
	type: "movie",
	releaseDate: "2020-01-01",
};

afterEach(() => {
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("dashboard hero warm failure", () => {
	test("a failed refetch with cached slides keeps the slide under the refresh note and retry", () => {
		let refetchCalls = 0;
		heroQuery = {
			data: [ITEM],
			isPending: false,
			isError: true,
			error: new Error("offline"),
			refetch: () => {
				refetchCalls += 1;

				return Promise.resolve();
			},
		};
		const view = render(<DashboardHero />);

		expect(view.getByTestId("hero-info").textContent).toBe("First slide");
		expect(view.queryByText(m.web_recommendations_fetch_failed_short())).toBeNull();
		expect(view.getByRole("status").textContent).toBe(m.components_states_refresh_failed());

		fireEvent.click(view.getByRole("button", { name: m.common_try_again() }));
		expect(refetchCalls).toBe(1);
	});

	test("a failed refetch with a cached empty list shows the note above the empty hero", () => {
		heroQuery = {
			data: [],
			isPending: false,
			isError: true,
			error: new Error("offline"),
			refetch: () => Promise.resolve(),
		};
		const view = render(<DashboardHero />);

		expect(view.getByTestId("hero-empty")).toBeTruthy();
		expect(view.getByRole("status").textContent).toBe(m.components_states_refresh_failed());
	});

	test("a cold error still exposes the dashboard h1", () => {
		heroQuery = {
			data: undefined,
			isPending: false,
			isError: true,
			error: new Error("offline"),
			refetch: () => Promise.resolve(),
		};
		const view = render(<DashboardHero />);

		expect(view.getByRole("heading", { level: 1, name: m.navbar_dashboard() })).toBeTruthy();
	});

	test("a rotating slideshow exposes a pause control that toggles to resume", () => {
		const secondItem = { ...ITEM, id: "meta-2", title: "Second slide" };
		heroQuery = {
			data: [ITEM, secondItem],
			isPending: false,
			isError: false,
			error: null,
			refetch: () => Promise.resolve(),
		};
		const view = render(<DashboardHero />);

		const pause = view.getByRole("button", { name: m.web_hero_pause_rotation() });
		expect(pause.getAttribute("aria-pressed")).toBe("false");
		fireEvent.click(pause);

		const resume = view.getByRole("button", { name: m.web_hero_resume_rotation() });
		expect(resume.getAttribute("aria-pressed")).toBe("true");
	});
});
