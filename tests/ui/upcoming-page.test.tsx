import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { ReactNode } from "react";
import type { UpcomingDayGroup } from "@/pages/web/upcoming/utils/upcoming-calendar";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The calendar renders server pages in server order and keeps all filter state in the URL hook. */
ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");

interface MockLinkProps {
	to: string;
	params?: { id: string };
	search?: { q?: string };
	children: ReactNode;
	className?: string;
	"aria-label"?: string;
}

function MockLink({ to, params, search, children, ...props }: MockLinkProps) {
	let href = to;
	if (params?.id !== undefined) {
		href = to.replace("$id", params.id);
	} else if (search?.q !== undefined) {
		href = `${to}?q=${encodeURIComponent(search.q)}`;
	}

	return (
		<a href={href} {...props}>
			{children}
		</a>
	);
}

await mock.module("@tanstack/react-router", () => ({ Link: MockLink }));

const setFrom = mock((_value: string) => undefined);
const setTo = mock((_value: string) => undefined);
const setPage = mock((_value: number) => undefined);
const refetch = mock(() => Promise.resolve());

interface PageState {
	query: { isLoading: boolean; isError: boolean; error: Error | null; refetch: () => Promise<unknown> };
	groups: UpcomingDayGroup[];
	filters: { from: string; to: string; libraryId?: string; type: "any" | "movie" | "episode" };
	page: number;
	total: number;
	totalPages: number;
	actions: {
		setFrom: (value: string) => void;
		setTo: (value: string) => void;
		setLibrary: (value: string) => void;
		setType: (value: "any" | "movie" | "episode") => void;
		setPage: (value: number) => void;
	};
}

let state: PageState;
await mock.module("@/pages/web/upcoming/use-upcoming-page", () => ({ useUpcomingPage: () => state }));
await mock.module("@/client/hooks/use-libraries", () => ({
	useLibrariesQuery: () => ({ data: { data: [{ id: "lib-1", name: "Movies 4K" }] } }),
}));
await mock.module("@/client/hooks/use-discover-card-target", () => ({
	useDiscoverCardTarget: (card: { id: string; available: boolean }) => ({
		detailsId: card.available ? `meta-${card.id}` : undefined,
		playableId: card.available ? `file-${card.id}` : undefined,
		isLoading: false,
	}),
}));

const UpcomingPage = (await import("@/pages/web/upcoming/upcoming-page")).default;

const baseState = (): PageState => ({
	query: { isLoading: false, isError: false, error: null, refetch },
	groups: [
		{
			day: "2026-12-20",
			items: [
				{
					id: "ep-2",
					type: "episode",
					title: "Premiere",
					subtitle: "Serial",
					imagePath: null,
					year: 2026,
					airDate: "2026-12-20",
					seasonNumber: 2,
					episodeNumber: 5,
					absoluteNumber: null,
					available: true,
				},
			],
		},
		{
			day: "2026-12-10",
			items: [
				{
					id: "movie-1",
					type: "movie",
					title: "Interior",
					subtitle: null,
					imagePath: null,
					year: 2026,
					airDate: "2026-12-10",
					seasonNumber: null,
					episodeNumber: null,
					absoluteNumber: null,
					available: false,
				},
			],
		},
	],
	filters: { from: "2026-12-01", to: "2026-12-31", type: "any" },
	page: 1,
	total: 2,
	totalPages: 1,
	actions: {
		setFrom,
		setTo,
		setLibrary: mock(),
		setType: mock(),
		setPage,
	},
});

beforeAll(() => {
	state = baseState();
});

afterEach(() => {
	cleanup();
	state = baseState();
	setFrom.mockClear();
	setTo.mockClear();
	setPage.mockClear();
	refetch.mockClear();
});

afterAll(() => {
	unregisterDom();
});

function renderPage() {
	return render(<UpcomingPage />);
}

describe("upcoming page", () => {
	test("keeps the server's day order and links available cards to their title", async () => {
		const view = renderPage();
		const body = view.baseElement;
		await waitFor(() => expect(within(body).getByText("Premiere")).not.toBeNull());

		const headings = [...body.querySelectorAll("h2")].map((heading) => heading.textContent);
		expect(headings[0]).toContain("December 20, 2026");
		expect(headings[1]).toContain("December 10, 2026");
		expect(within(body).getByText("S2 E5")).not.toBeNull();
		expect(within(body).getByText("Available now")).not.toBeNull();
		expect(within(body).getByText("Not in the library yet")).not.toBeNull();
		expect(body.querySelector('a[href="/details/meta-ep-2"]')).not.toBeNull();
		expect(body.querySelector('a[href="/search?q=Interior"]')).not.toBeNull();
	});

	test("date controls report changes to the URL-backed hook", async () => {
		const view = renderPage();
		const body = view.baseElement;
		await waitFor(() => expect(within(body).getByLabelText("From")).not.toBeNull());

		fireEvent.change(within(body).getByLabelText("From"), { target: { value: "2027-01-01" } });
		fireEvent.change(within(body).getByLabelText("To"), { target: { value: "2027-01-31" } });
		expect(setFrom).toHaveBeenCalledWith("2027-01-01");
		expect(setTo).toHaveBeenCalledWith("2027-01-31");
	});

	test("pagination asks the hook for the next server page", async () => {
		state = { ...baseState(), totalPages: 3 };
		const view = renderPage();
		const body = view.baseElement;
		await waitFor(() => expect(within(body).getByRole("link", { name: "Go to next page" })).not.toBeNull());

		fireEvent.click(within(body).getByRole("link", { name: "Go to next page" }));
		expect(setPage).toHaveBeenCalledWith(2);
	});

	test("empty and error states offer a way forward", async () => {
		state = { ...baseState(), groups: [] };
		let view = renderPage();
		await waitFor(() => expect(within(view.baseElement).getByText("Nothing is scheduled in this range.")).not.toBeNull());
		expect(view.baseElement.querySelector('a[href="/discovery"]')).not.toBeNull();
		cleanup();

		state = { ...baseState(), groups: [], query: { isLoading: false, isError: true, error: new Error("boom"), refetch } };
		view = renderPage();
		await waitFor(() => expect(within(view.baseElement).getByText("Failed to load upcoming titles.")).not.toBeNull());
		fireEvent.click(within(view.baseElement).getByRole("button", { name: "Try again" }));
		expect(refetch).toHaveBeenCalled();
	});
});
