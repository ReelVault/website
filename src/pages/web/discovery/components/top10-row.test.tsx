import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource, mockRouter } from "@/test-utils/test-harness";

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

interface CardProps {
	metadata: { id: string; title: string };
	hideGenres?: boolean;
	callout?: string;
	caption?: string;
	accessibleLabel?: string;
}

const cards: CardProps[] = [];

function CardStub(props: CardProps) {
	cards.push(props);

	return (
		<div data-testid={`card-${props.metadata.id}`} data-accessible-label={props.accessibleLabel}>
			{props.caption}
		</div>
	);
}

const PLAYS = /plays/;

const items = [
	{ rank: 3, plays: 12, metadata: { id: "c", title: "Third" } },
	{ rank: 1, plays: 30, metadata: { id: "a", title: "First" } },
	{ rank: 2, plays: 20, metadata: { id: "b", title: "Second" } },
];

const periods: string[] = [];
let variant: "success" | "empty" | "error" | "cold-error" | "pending" = "success";
let retries = 0;

const top10Hook = await import("@/client/hooks/use-top10");
await mock.module("@/client/hooks/use-top10", () => ({
	...top10Hook,
	useTop10: (period: string) => {
		periods.push(period);

		let data: { items: typeof items } | { items: never[] } | undefined;

		if (variant === "empty") data = { items: [] };
		else if (variant === "cold-error" || variant === "pending") data = undefined;
		else data = { items };

		return {
			isPending: variant === "pending",
			isError: variant === "error" || variant === "cold-error",
			isSuccess: variant === "success" || variant === "empty",
			error: variant === "error" || variant === "cold-error" ? new Error("ranking failed") : null,
			refetch: () => {
				retries += 1;

				return Promise.resolve();
			},
			data,
		};
	},
}));

await mock.module("@/components/cards/metadata-card", () => ({ MetadataCard: CardStub }));

// The carousel hosts the shared card-action provider, which reads permissions
// and the current profile once for the row — stub those reads and the router.
await mockRouter({ useNavigate: () => () => Promise.resolve() });
await mockClientResource({
	me: {
		get: () => Promise.resolve({ user: null, profile: null }),
		getPermissions: () => Promise.resolve({ permissions: [], capabilities: {} }),
	},
});

const { act, cleanup, fireEvent, render } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { Top10Row } = await import("@/pages/web/discovery/components/top10-row");

function renderRow() {
	return render(
		<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
			<Top10Row />
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	variant = "success";
	cards.length = 0;
	periods.length = 0;
	retries = 0;
});
afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
});
registerDomSuite();

describe("Top 10 row", () => {
	test("renders the server order with ranks and plays in each accessible name", () => {
		const view = renderRow();

		expect(cards.map((card) => card.metadata.id)).toEqual(["c", "a", "b"]);
		expect(["3", "1", "2"].map((rank) => view.getByText(rank).closest("svg")?.getAttribute("aria-hidden"))).toEqual([
			"true",
			"true",
			"true",
		]);
		expect(cards.every((card) => card.hideGenres === true && card.callout === undefined)).toBe(true);
		expect(cards[0]?.accessibleLabel).toContain("rank 3");
		expect(cards[0]?.accessibleLabel).toContain("12 plays");
		expect(view.getAllByText(PLAYS).length).toBeGreaterThan(0);
		expect(periods[0]).toBe("week");
	});

	test("switching the window asks the server for the month", () => {
		const view = renderRow();

		fireEvent.click(view.getByRole("button", { name: "Month" }));

		expect(periods.at(-1)).toBe("month");
		expect(view.getByText("Most played on this server this month.")).not.toBeNull();
	});

	test("empty payload shows an empty state instead of cards", () => {
		variant = "empty";
		const view = renderRow();

		expect(view.getByText("Nothing in the ranking yet")).not.toBeNull();
		expect(cards).toEqual([]);
	});

	test("a failed refetch with cached items keeps the carousel", () => {
		variant = "error";
		const view = renderRow();

		expect(cards.map((card) => card.metadata.id)).toEqual(["c", "a", "b"]);
		expect(view.queryByText("Could not load the Top 10 ranking")).toBeNull();
	});

	test("a cold failure without cached items shows a retryable error state", async () => {
		variant = "cold-error";
		let view!: ReturnType<typeof render>;
		await act(async () => {
			view = renderRow();
			await Promise.resolve();
		});

		expect(view.getByText("Could not load the Top 10 ranking")).not.toBeNull();
		expect(cards).toEqual([]);
		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(retries).toBe(1);
	});

	test("pending payload shows a skeleton, never a card", () => {
		variant = "pending";
		const view = renderRow();

		expect(view.container.querySelector('[aria-busy="true"]')).not.toBeNull();
		expect(cards).toEqual([]);
	});
});
