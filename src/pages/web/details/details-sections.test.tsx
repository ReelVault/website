import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { ComponentProps, ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The cast section and actor shelves share one cast query: pending shows a skeleton, failure shows retry, empty shows nothing. */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

interface CastPerson {
	role: string;
	character: string;
	data: { id: string; name: string };
}
let castMode: "pending" | "error" | "warm-error" | "empty" | "cast" = "pending";
let castRefetches = 0;

const TRY_AGAIN_LINK = /try again/i;

function StubLazyRender({ children }: { children: () => ReactNode }) {
	return <>{children()}</>;
}
function StubDetailsCast({ cast }: { cast: CastPerson[] }) {
	return <p>{`cast-${cast.length}`}</p>;
}
function StubDetailsSimilarByActor({ actor }: { actor: CastPerson }) {
	return <p>{`more-${actor.data.name}`}</p>;
}

await mock.module("@tanstack/react-router", () => ({
	Link: () => null,
	useNavigate: () => () => undefined,
	useParams: () => ({}),
	useSearch: () => ({}),
	useRouter: () => ({}),
	useLocation: () => ({}),
	Outlet: () => null,
}));
await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useMetadataCast: () => {
		if (castMode === "pending") {
			return {
				data: undefined,
				isPending: true,
				isError: false,
				error: null,
				refetch: () => undefined,
			};
		}

		if (castMode === "error") {
			return {
				data: undefined,
				isPending: false,
				isError: true,
				error: new Error("boom"),
				refetch: () => {
					castRefetches += 1;

					return undefined;
				},
			};
		}

		if (castMode === "empty") {
			return { data: [], isPending: false, isError: false, error: null, refetch: () => undefined };
		}

		const cast: CastPerson[] = [
			{ role: "Acting", character: "Hero", data: { id: "person-1", name: "Ada Actor" } },
			{ role: "Directing", character: "", data: { id: "person-2", name: "Dee Director" } },
		];

		if (castMode === "warm-error") {
			return {
				data: cast,
				isPending: false,
				isError: true,
				error: new Error("boom"),
				refetch: () => {
					castRefetches += 1;

					return undefined;
				},
			};
		}

		return { data: cast, isPending: false, isError: false, error: null, refetch: () => undefined };
	},
	useMetadataCollection: () => ({ data: undefined, isPending: false, isError: false, error: null, refetch: () => undefined }),
	useMetadataRelated: () => ({ data: { data: [] }, isLoading: false, isError: false, refetch: () => undefined }),
	useMetadataSimilarByActor: () => ({ data: { data: [] }, isLoading: false, isError: false, refetch: () => undefined }),
}));
await mock.module("@/components/lazy-render", () => ({ LazyRender: StubLazyRender }));
await mock.module("@/plugin-host/tab-host.lazy", () => ({ PluginTabHost: () => null }));
await mock.module("./sections/details-collections", () => ({ DetailsCollections: () => null }));
await mock.module("./sections/details-cast", () => ({ DetailsCast: StubDetailsCast }));
await mock.module("./sections/details-related", () => ({ DetailsRelated: () => null }));
await mock.module("./sections/details-more-like", () => ({ DetailsSimilarByActor: StubDetailsSimilarByActor }));
await mock.module("./sections/details-files", () => ({ DetailsFiles: () => null }));
await mock.module("./sections/details-seasons", () => ({ DetailsSeasons: () => null }));
await mock.module("./sections/details-history", () => ({ DetailsHistory: () => null }));
await mock.module("@/components/smart-downloads-section", () => ({ SmartDownloadsSection: () => null }));

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { DetailsSections } = await import("@/pages/web/details/details-sections");

const METADATA = { id: "title-1", type: "movie", collections: [] } as unknown as ComponentProps<typeof DetailsSections>["metadata"];
const LAYOUT: ComponentProps<typeof DetailsSections>["layout"] = {
	hiddenSections: ["seasons", "history", "technicalInfo"],
	metaOrder: ["year", "genres", "versions"],
};

afterEach(() => {
	cleanup();
	castMode = "pending";
	castRefetches = 0;
});
registerDomSuite(() => {
	mock.restore();
});

describe("details cast sections", () => {
	test("a pending cast query renders skeleton placeholders in both cast-fed sections", () => {
		const view = render(<DetailsSections metadata={METADATA} id="title-1" layout={LAYOUT} />);

		expect(view.getByText("Cast & Crew")).toBeTruthy();
		expect(view.getAllByRole("status").length).toBeGreaterThan(0);
		expect(view.queryByText("Could not fetch cast.")).toBeNull();
	});

	test("a failed cast query renders the error state with retry in both cast-fed sections", () => {
		castMode = "error";

		const view = render(<DetailsSections metadata={METADATA} id="title-1" layout={LAYOUT} />);

		expect(view.getAllByText("Could not fetch cast.")).toHaveLength(2);

		fireEvent.click(view.getAllByRole("button", { name: TRY_AGAIN_LINK })[0] as HTMLElement);
		expect(castRefetches).toBe(1);
	});

	test("a failed cast refetch keeps both sections' content under one polite note with retry", async () => {
		castMode = "warm-error";

		const view = render(<DetailsSections metadata={METADATA} id="title-1" layout={LAYOUT} />);

		await waitFor(() => expect(view.getByText("cast-2")).toBeTruthy());
		expect(view.getByText("more-Ada Actor")).toBeTruthy();
		// One shared cast query, two sections: exactly one polite note (the
		// cast section's), no duplicate above the actor shelves, no alerts.
		expect(view.getAllByRole("status")).toHaveLength(1);
		expect(view.queryByRole("alert")).toBeNull();

		fireEvent.click(view.getAllByRole("button", { name: TRY_AGAIN_LINK })[0] as HTMLElement);
		expect(castRefetches).toBe(1);
	});

	test("an actor shelf shows the one refresh note when the cast section is hidden", async () => {
		castMode = "warm-error";
		const hiddenCastLayout = { ...LAYOUT, hiddenSections: [...LAYOUT.hiddenSections, "cast" as const] };

		const view = render(<DetailsSections metadata={METADATA} id="title-1" layout={hiddenCastLayout} />);

		await waitFor(() => expect(view.getByText("more-Ada Actor")).toBeTruthy());
		expect(view.queryByText("cast-2")).toBeNull();
		expect(view.getAllByRole("status")).toHaveLength(1);
		expect(view.queryByRole("alert")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: TRY_AGAIN_LINK }));
		expect(castRefetches).toBe(1);
	});

	test("an empty cast renders no cast section and no actor shelves", () => {
		castMode = "empty";

		const view = render(<DetailsSections metadata={METADATA} id="title-1" layout={LAYOUT} />);

		expect(view.queryByText("Cast & Crew")).toBeNull();
		expect(view.queryByText("Could not fetch cast.")).toBeNull();
		expect(view.queryByRole("status")).toBeNull();
	});

	test("a settled cast renders the cast section and shelves for leading actors only", async () => {
		castMode = "cast";

		const view = render(<DetailsSections metadata={METADATA} id="title-1" layout={LAYOUT} />);

		await waitFor(() => expect(view.getByText("cast-2")).toBeTruthy());
		await waitFor(() => expect(view.getByText("more-Ada Actor")).toBeTruthy());
		expect(view.queryByText("more-Dee Director")).toBeNull();
	});
});
