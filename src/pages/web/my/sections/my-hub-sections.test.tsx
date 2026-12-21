import { afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The rated-titles section reads two queries (ratings, then the cards for
 * them). Its synthetic query must only claim "data present" when both reads
 * have data: a cold cards failure beside loaded ratings is an error with a
 * retry, not an empty ratings list.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

await mockRouter();

interface FakeQuery {
	data: unknown;
	isPending: boolean;
	isError: boolean;
	error: Error | null;
	refetch: () => Promise<unknown>;
}

function fakeQuery(overrides: Partial<FakeQuery> = {}): FakeQuery {
	return { data: undefined, isPending: false, isError: false, error: null, refetch: () => Promise.resolve(null), ...overrides };
}

let ratingsState: FakeQuery = fakeQuery();
let cardsState: FakeQuery = fakeQuery();

const reactQueryModule = await import("@tanstack/react-query");
await mock.module("@tanstack/react-query", () => ({
	...reactQueryModule,
	useQuery: () => ratingsState,
}));

const metadataQueriesModule = await import("@/client/hooks/use-metadata-queries");
await mock.module("@/client/hooks/use-metadata-queries", () => ({
	...metadataQueriesModule,
	useMetadataCards: () => cardsState,
}));

function RatedCardStub() {
	return <div data-testid="rated-card" />;
}

function MetadataCardActionsProviderStub({ children }: { children: ReactNode }) {
	return <>{children}</>;
}

await mock.module("@/components/cards/metadata-card", () => ({
	MetadataCard: RatedCardStub,
}));
await mock.module("@/components/cards/metadata-card-actions-provider", () => ({
	MetadataCardActionsProvider: MetadataCardActionsProviderStub,
}));

interface NavigationLike {
	admin: string[];
	user: string[];
	hidden: string[];
	pluginPages: string[];
}

const DOWNLOADS = [{ id: "job-1", title: "Test Film", status: "completed" }];

let navigation: NavigationLike | null = null;
let downloadsEnabled: boolean | undefined;

const viewerHooks = await import("@/client/hooks/use-viewer");
await mock.module("@/client/hooks/use-viewer", () => ({
	...viewerHooks,
	useMeNavigation: () => ({ navigation, isLoading: false }),
}));

const downloadsHooks = await import("@/client/hooks/use-downloads");
await mock.module("@/client/hooks/use-downloads", () => ({
	...downloadsHooks,
	useUserDownloads: (_params?: unknown, options?: { enabled?: boolean }) => {
		downloadsEnabled = options?.enabled;

		return fakeQuery({ data: DOWNLOADS });
	},
}));

const { DownloadsSection, RatedTitlesSection } = await import("./my-hub-sections");

afterEach(() => {
	cleanup();
	ratingsState = fakeQuery();
	cardsState = fakeQuery();
	navigation = null;
	downloadsEnabled = undefined;
});
registerDomSuite(() => mock.restore());

const RATINGS = { data: [{ metadataId: "m1", rating: 2 }] };

describe("RatedTitlesSection", () => {
	test("a cold cards failure with ratings loaded shows the error state, not the empty state", () => {
		ratingsState = fakeQuery({ data: RATINGS });
		cardsState = fakeQuery({ isError: true, error: new Error("boom") });

		const view = render(<RatedTitlesSection />);

		expect(view.getByText(m.my_hub_rated_error())).toBeTruthy();
		expect(view.queryByText(m.my_hub_rated_empty_title())).toBeNull();
		expect(view.queryByTestId("rated-card")).toBeNull();
	});

	test("a failed cards refetch with both reads cached keeps the rated cards", () => {
		ratingsState = fakeQuery({ data: RATINGS, isError: true, error: new Error("boom") });
		cardsState = fakeQuery({ data: [{ id: "m1" }], isError: true, error: new Error("boom") });

		const view = render(<RatedTitlesSection />);

		expect(view.getByTestId("rated-card")).toBeTruthy();
		expect(view.queryByText(m.my_hub_rated_error())).toBeNull();
	});

	test("an empty ratings answer keeps the empty state (no cards are read)", () => {
		ratingsState = fakeQuery({ data: { data: [] } });

		const view = render(<RatedTitlesSection />);

		expect(view.getByText(m.my_hub_rated_empty_title())).toBeTruthy();
		expect(view.queryByText(m.my_hub_rated_error())).toBeNull();
	});
});

const OFFERED_NAVIGATION: NavigationLike = { admin: [], user: ["my", "downloads"], hidden: [], pluginPages: [] };
const POLICY_HIDDEN_NAVIGATION: NavigationLike = { admin: [], user: ["my"], hidden: ["downloads"], pluginPages: [] };
const NOT_OFFERED_NAVIGATION: NavigationLike = { admin: [], user: ["my"], hidden: [], pluginPages: [] };

describe("DownloadsSection", () => {
	test("shows the downloads heading and job cards while the server offers downloads", () => {
		navigation = OFFERED_NAVIGATION;
		const view = render(<DownloadsSection />);

		expect(view.getByText(m.user_downloads_heading())).toBeTruthy();
		expect(view.getByText("Test Film")).toBeTruthy();
		expect(downloadsEnabled).not.toBe(false);
	});

	test("renders nothing and asks for no downloads while the server hides downloads", () => {
		navigation = POLICY_HIDDEN_NAVIGATION;
		const view = render(<DownloadsSection />);

		expect(view.container.textContent).toBe("");
		expect(downloadsEnabled).toBe(false);
	});

	test("renders nothing while the server does not offer downloads at all", () => {
		navigation = NOT_OFFERED_NAVIGATION;
		const view = render(<DownloadsSection />);

		expect(view.container.textContent).toBe("");
		expect(downloadsEnabled).toBe(false);
	});

	test("keeps the section while navigation is unavailable (offline fallback)", () => {
		navigation = null;
		const view = render(<DownloadsSection />);

		expect(view.getByText("Test Film")).toBeTruthy();
		expect(downloadsEnabled).not.toBe(false);
	});
});
